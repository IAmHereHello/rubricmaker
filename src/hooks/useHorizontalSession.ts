import { useState, useEffect, useCallback, useRef } from 'react';
import { StudentGradingData } from '@/types/rubric';
import { GradingSessionState } from '@/lib/excel-state';
import { useToast } from '@/components/ui/use-toast';
import { useResultsStore } from '@/hooks/useResultsStore';
import { useSessionStore } from '@/hooks/useSessionStore';

interface SessionSnapshot {
    rubricId: string;
    currentRowIndex: number;
    studentOrder: string[];
    currentStudentIndex: number;
    studentsData: Map<string, StudentGradingData>;
    completedStudentCount: number;
}

interface RestoredSession {
    currentRowIndex: number;
    studentOrder: string[];
    currentStudentIndex: number;
    studentsData: Map<string, StudentGradingData>;
    completedStudentCount: number;
    initialStudentNames?: string[];
}

interface UseHorizontalSessionProps {
    rubricId: string;
    activeStudentNames: string[];
    /** Called once on mount when a saved session is found */
    onRestore: (session: RestoredSession) => void;
    /** Called once on mount with results from the DB to merge into studentsData */
    onHydrateResults: (studentsData: Map<string, StudentGradingData>, names: string[]) => void;
    autosaveIntervalMs?: number;
}

/**
 * Manages session persistence: load on mount, autosave on interval,
 * save on student completion. Also hydrates grading data from the DB on mount.
 */
export function useHorizontalSession({
    rubricId,
    activeStudentNames,
    onRestore,
    onHydrateResults,
    autosaveIntervalMs = 60_000,
}: UseHorizontalSessionProps) {
    const { toast } = useToast();
    const { saveSession, fetchSession } = useSessionStore();
    const { fetchResults } = useResultsStore();

    const [autosaveEnabled, setAutosaveEnabled] = useState(true);
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const hasUnsavedChangesRef = useRef(false);
    const [completedStudentCount, setCompletedStudentCount] = useState(0);

    // A ref that the orchestrator keeps up-to-date so autosave always
    // reads current state without restarting the interval on every change.
    const stateRef = useRef<SessionSnapshot>({
        rubricId,
        currentRowIndex: 0,
        studentOrder: [],
        currentStudentIndex: 0,
        studentsData: new Map(),
        completedStudentCount: 0,
    });

    const updateStateRef = useCallback((snapshot: SessionSnapshot) => {
        stateRef.current = snapshot;
    }, []);

    // ── Save helper ────────────────────────────────────────────────────────

    const saveSessionToStorage = useCallback(() => {
        const { rubricId, currentRowIndex, studentOrder, currentStudentIndex, studentsData, completedStudentCount } =
            stateRef.current;
        const dataObj: Record<string, StudentGradingData> = {};
        studentsData.forEach((val, key) => { dataObj[key] = val; });
        const sessionState: GradingSessionState = {
            rubricId,
            currentRowIndex,
            studentOrder: studentOrder.length > 0 ? studentOrder : [],
            currentStudentIndex,
            studentsData: dataObj,
            initialStudentNames: activeStudentNames,
            timestamp: Date.now(),
            completedStudentCount,
        };
        saveSession(rubricId, sessionState);
    }, [saveSession, activeStudentNames]);

    // ── Load session on mount ──────────────────────────────────────────────

    useEffect(() => {
        const load = async () => {
            const session = await fetchSession(rubricId);
            if (!session || session.rubricId !== rubricId) return;
            try {
                const dataMap = new Map<string, StudentGradingData>();
                Object.entries(session.studentsData).forEach(([key, val]) => {
                    dataMap.set(key, val as StudentGradingData);
                });
                onRestore({
                    currentRowIndex: session.currentRowIndex,
                    studentOrder: session.studentOrder,
                    currentStudentIndex: session.currentStudentIndex,
                    studentsData: dataMap,
                    completedStudentCount: session.completedStudentCount || 0,
                    initialStudentNames: session.initialStudentNames,
                });
                toast({ title: 'Session Resumed', description: 'We picked up right where you left off.' });
            } catch (_) {
                // Corrupt session — ignore
            }
        };
        load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rubricId]);

    // ── Hydrate from DB on mount ───────────────────────────────────────────

    useEffect(() => {
        fetchResults(rubricId).then(() => {
            const results = useResultsStore.getState().getResultsByRubric(rubricId);
            if (results.length === 0) return;

            const dataMap = new Map<string, StudentGradingData>();
            results.forEach((r) => {
                dataMap.set(r.studentName, {
                    studentName: r.studentName,
                    selections: r.selections || {},
                    cellFeedback: r.cellFeedback || [],
                    generalFeedback: r.generalFeedback || '',
                    calculationCorrect: r.calculationCorrect || {},
                    rowScores: r.rowScores,
                    extraConditionsMet: r.extraConditionsMet,
                    metRequirements: r.metRequirements,
                    selectedRoute: r.selectedRoute,
                    rubricVersion: r.rubricVersion,
                    is_self_assessment: r.is_self_assessment,
                });
            });
            const names = results.map((r) => r.studentName);
            onHydrateResults(dataMap, names);
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rubricId]);

    // ── Sync hasUnsavedChanges state into ref ─────────────────────────────
    useEffect(() => {
        hasUnsavedChangesRef.current = hasUnsavedChanges;
    }, [hasUnsavedChanges]);

    // ── Autosave on interval ───────────────────────────────────────────────

    useEffect(() => {
        if (!autosaveEnabled) return;
        const id = setInterval(() => {
            if (hasUnsavedChangesRef.current) {
                saveSessionToStorage();
                setHasUnsavedChanges(false);
            }
        }, autosaveIntervalMs);
        return () => clearInterval(id);
    }, [autosaveEnabled, autosaveIntervalMs, saveSessionToStorage]);

    // ── Save on each student completion ────────────────────────────────────

    useEffect(() => {
        if (completedStudentCount > 0 && autosaveEnabled) {
            saveSessionToStorage();
            setHasUnsavedChanges(false);
        }
    }, [completedStudentCount, autosaveEnabled, saveSessionToStorage]);

    return {
        autosaveEnabled,
        setAutosaveEnabled,
        hasUnsavedChanges,
        setHasUnsavedChanges,
        completedStudentCount,
        setCompletedStudentCount,
        saveSessionToStorage,
        updateStateRef,
    };
}
