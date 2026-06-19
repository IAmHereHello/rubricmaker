import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRubricStore } from '@/hooks/useRubricStore';
import { useResultsStore } from '@/hooks/useResultsStore';
import { useSessionStore } from '@/hooks/useSessionStore';
import { useToast } from '@/components/ui/use-toast';
import { exportGradingSession, GradingSessionState } from '@/lib/excel-state';
import { GradedStudent, Rubric, StudentGradingData } from '@/types/rubric';
import { useHorizontalStudents } from './useHorizontalStudents';
import { useHorizontalScoring } from './useHorizontalScoring';
import { useHorizontalSession } from './useHorizontalSession';

// ── Types ──────────────────────────────────────────────────────────────────

export interface UseHorizontalGradingProps {
    rubric: Rubric;
    initialStudentNames: string[];
    className: string;
}

export interface GradingUnit {
    id: string;
    name: string;
    rows: Rubric['rows'];
    rule: Rubric['learningGoalRules'] extends (infer R)[] ? R | undefined : undefined;
}

// ── Hook ───────────────────────────────────────────────────────────────────

export function useHorizontalGrading({
    rubric,
    initialStudentNames,
    className,
}: UseHorizontalGradingProps) {
    const navigate = useNavigate();
    const { addGradedStudent } = useRubricStore();
    const { saveResult } = useResultsStore();
    const { clearSession } = useSessionStore();
    const { toast } = useToast();

    // ── Mode flags ─────────────────────────────────────────────────────────
    const isExam = rubric.type === 'exam';
    const isMastery = rubric.gradingMethod === 'mastery';

    // ── Navigation state (owned by orchestrator) ───────────────────────────
    const [currentRowIndex, setCurrentRowIndex] = useState(0);
    const [studentOrder, setStudentOrder] = useState<string[]>([]);
    const [currentStudentIndex, setCurrentStudentIndex] = useState(0);
    const [showCompletionDialog, setShowCompletionDialog] = useState(false);

    // ── Grading units ──────────────────────────────────────────────────────
    const gradingUnits = useMemo<GradingUnit[]>(() => {
        if (isMastery && rubric.learningGoalRules) {
            const groups: { [key: string]: typeof rubric.rows } = {};
            rubric.rows.forEach((r) => {
                const g = r.learningGoal || 'Uncategorized';
                if (!groups[g]) groups[g] = [];
                groups[g].push(r);
            });
            return rubric.learningGoalRules.map((rule) => ({
                id: rule.learningGoal,
                name: rule.learningGoal,
                rows: groups[rule.learningGoal] || [],
                rule,
            }));
        }
        return rubric.rows.map((r) => ({
            id: r.id,
            name: r.name,
            rows: [r],
            rule: undefined,
        }));
    }, [rubric, isMastery]);

    // ── Navigation helpers ─────────────────────────────────────────────────
    const isFirstRow = currentRowIndex === 0;
    const currentRow = rubric.rows[currentRowIndex];

    const currentUnitIndex = useMemo(() => {
        if (!currentRow) return 0;
        return gradingUnits.findIndex((u) => u.rows.some((r) => r.id === currentRow.id));
    }, [gradingUnits, currentRow]);

    const currentUnit = gradingUnits[currentUnitIndex] || gradingUnits[0];
    const isFirstUnit = currentUnitIndex === 0;

    // ── Sub-hooks ──────────────────────────────────────────────────────────

    const students = useHorizontalStudents({ initialStudentNames });

    const scoring = useHorizontalScoring({
        rubric,
        isExam,
        isMastery,
        currentStudentName: isFirstRow ? students.nameInput : studentOrder[currentStudentIndex] || '',
        currentRow,
        currentUnit,
        currentUnitIndex,
    });

    // Convenience alias — used throughout orchestrator handlers
    const currentStudentName = isFirstRow ? students.nameInput : studentOrder[currentStudentIndex] || '';

    const session = useHorizontalSession({
        rubricId: rubric.id,
        activeStudentNames: students.activeStudentNames,
        onRestore: useCallback(
            ({ currentRowIndex, studentOrder, currentStudentIndex, studentsData, completedStudentCount, initialStudentNames }) => {
                setCurrentRowIndex(currentRowIndex);
                setStudentOrder(studentOrder);
                setCurrentStudentIndex(currentStudentIndex);
                scoring.setStudentsData(studentsData);
                session.setCompletedStudentCount(completedStudentCount);
                if (initialStudentNames && initialStudentNames.length > 0) {
                    students.setActiveStudentNames(initialStudentNames);
                }
            },
            // eslint-disable-next-line react-hooks/exhaustive-deps
            []
        ),
        onHydrateResults: useCallback(
            (dataMap: Map<string, StudentGradingData>, names: string[]) => {
                scoring.setStudentsData((prev) => {
                    const next = new Map(prev);
                    let changed = false;
                    dataMap.forEach((val, key) => {
                        if (!next.has(key)) { next.set(key, val); changed = true; }
                    });
                    return changed ? next : prev;
                });
                students.setActiveStudentNames((prev) => {
                    const combined = Array.from(new Set([...prev, ...names]));
                    return combined.length !== prev.length ? combined : prev;
                });
            },
            // eslint-disable-next-line react-hooks/exhaustive-deps
            []
        ),
    });

    // ── Keep stateRef current so autosave always reads fresh state ─────────
    useEffect(() => {
        session.updateStateRef({
            rubricId: rubric.id,
            currentRowIndex,
            studentOrder,
            currentStudentIndex,
            studentsData: scoring.studentsData,
            completedStudentCount: session.completedStudentCount,
        });
    }, [rubric.id, currentRowIndex, studentOrder, currentStudentIndex, scoring.studentsData, session.completedStudentCount, session.updateStateRef]);

    // Mark unsaved whenever relevant state changes
    useEffect(() => {
        if (scoring.studentsData.size === 0 && currentRowIndex === 0 && currentStudentIndex === 0) return;
        session.setHasUnsavedChanges(true);
    }, [rubric.id, currentRowIndex, studentOrder, currentStudentIndex, scoring.studentsData, session.completedStudentCount]);

    // ── Derived state ──────────────────────────────────────────────────────

    const currentStudentData = scoring.currentStudentData;

    const isRowInRoute = useMemo(() => {
        if (!currentStudentData.selectedRoute) return true;
        return !currentRow?.routes || currentRow.routes.includes(currentStudentData.selectedRoute);
    }, [currentRow, currentStudentData.selectedRoute]);

    const availableNames = useMemo(() => {
        if (!isFirstUnit) return [];
        const graded = Array.from(scoring.studentsData.keys());
        return students.activeStudentNames.filter(
            (name) => !graded.includes(name) && name.toLowerCase().includes(students.nameInput.toLowerCase())
        );
    }, [students.activeStudentNames, scoring.studentsData, students.nameInput, isFirstUnit]);

    const totalStudents = isFirstRow ? students.activeStudentNames.length : studentOrder.length;
    const totalCells = gradingUnits.reduce((acc, u) => acc + u.rows.length * totalStudents, 0);
    const progressPercent = totalCells > 0 ? (scoring.completedCells / totalCells) * 100 : 0;
    const studentsGradedThisUnit = isFirstRow ? studentOrder.length : currentStudentIndex;
    const unitProgress = totalStudents > 0 ? (studentsGradedThisUnit / totalStudents) * 100 : 0;

    // ── "Next" button disabled logic ───────────────────────────────────────
    const isNextDisabled = useMemo(() => {
        if (!isFirstRow && currentStudentIndex >= studentOrder.length) return true;
        if (isFirstRow && !students.nameInput.trim()) return true;
        if (currentStudentData.notMadeRows?.[currentRow?.id]) return false;
        // Student's route doesn't include this row — allow advancing without a score
        if (!isFirstRow && !isRowInRoute) return false;
        if (isMastery) return currentStudentData.rowScores?.[currentRow?.id] === undefined;
        if (isExam) return scoring.currentManualScore === undefined;
        return !scoring.selectedColumn && scoring.currentManualScore === undefined;
    }, [
        isFirstRow, currentStudentIndex, studentOrder.length, students.nameInput,
        currentStudentData, currentRow, isMastery, isExam, isRowInRoute,
        scoring.currentManualScore, scoring.selectedColumn,
    ]);

    // ── Handler: moveToNextUnit ────────────────────────────────────────────
    const moveToNextUnit = useCallback(() => {
        const routeLabel = (r: string) =>
            r === 'orange' ? 'Oranje' : r === 'yellow' ? 'Geel' : 'Blauw';

        // Walk forward until we find a unit where at least one stacked student is eligible.
        // Units whose routes exclude every student in the stack are skipped with a toast.
        let searchIndex = currentUnitIndex + 1;
        while (searchIndex < gradingUnits.length) {
            const candidate = gradingUnits[searchIndex];
            const firstRow = candidate.rows[0];
            // No route restriction, or stack not yet built → this unit is reachable
            if (!firstRow.routes || firstRow.routes.length === 0 || studentOrder.length === 0) break;
            const hasEligible = studentOrder.some((name) => {
                const data = scoring.studentsData.get(name);
                return firstRow.routes!.includes(data?.selectedRoute as 'orange' | 'yellow' | 'blue');
            });
            if (hasEligible) break;
            // No eligible students for this unit — skip it and notify the teacher
            const routeNames = firstRow.routes.map(routeLabel).join('/');
            toast({
                title: `Vraag ${searchIndex + 1} overgeslagen`,
                description: `Geen leerlingen met route ${routeNames} in de stapel.`,
            });
            searchIndex++;
        }

        if (searchIndex >= gradingUnits.length) {
            setShowCompletionDialog(true);
            return;
        }

        const nextUnit = gradingUnits[searchIndex];
        const nextRowIndex = rubric.rows.findIndex((r) => r.id === nextUnit.rows[0].id);
        setCurrentRowIndex(nextRowIndex);
        setCurrentStudentIndex(0);
        scoring.setSelectedColumn(null);
        scoring.setCurrentManualScore(undefined);
    }, [currentUnitIndex, gradingUnits, rubric.rows, scoring, studentOrder, toast]);

    // ── Handler: handleColumnSelect ────────────────────────────────────────
    const handleColumnSelect = useCallback((columnId: string) => {
        scoring.setSelectedColumn(columnId);
    }, [scoring]);

    // ── Handler: handleUpdateStudentContext ────────────────────────────────
    const handleUpdateStudentContext = useCallback(
        (field: 'selectedRoute' | 'rubricVersion' | 'className', value: string) => {
            if (!currentStudentName) return;
            scoring.updateStudentData(currentStudentName, { [field]: value });
        },
        [currentStudentName, scoring]
    );

    // ── Handler: handleNextStudent (forward-ref for circular dependency) ───
    const handleNextStudentRef = useRef<(explicitUpdates?: Partial<StudentGradingData>) => Promise<void>>();

    const handleToggleNotMade = useCallback(() => {
        if (!currentStudentName || !currentRow) return;
        const currentNotMade = currentStudentData.notMadeRows?.[currentRow.id] || false;
        const newNotMadeValue = !currentNotMade;
        const newNotMadeMap = { ...(currentStudentData.notMadeRows || {}), [currentRow.id]: newNotMadeValue };
        if (newNotMadeValue) {
            handleNextStudentRef.current?.({ notMadeRows: newNotMadeMap });
        } else {
            scoring.updateStudentData(currentStudentName, { notMadeRows: newNotMadeMap });
        }
    }, [currentStudentName, currentRow, currentStudentData, scoring]);

    const handleNextStudent = useCallback(
        async (explicitUpdates?: Partial<StudentGradingData>) => {
            if (!currentStudentName) {
                toast({
                    title: 'Selecteer eerst een leerling',
                    description: 'Je moet een leerling selecteren of een naam invoeren voordat je doorgaat.',
                    variant: 'destructive',
                });
                return;
            }

            const studentData = scoring.getStudentData(currentStudentName);
            const sessionStudent = students.roster.find((s) => s.name === currentStudentName);
            const sessionStudentId = sessionStudent?.id;

            // Build updated grading data
            const newSelections = { ...studentData.selections };
            if (!isExam && scoring.selectedColumn) newSelections[currentRow.id] = scoring.selectedColumn;

            const newRowScores = { ...studentData.rowScores };
            if (scoring.currentManualScore !== undefined) {
                newRowScores[currentRow.id] =
                    typeof scoring.currentManualScore === 'string'
                        ? parseFloat(scoring.currentManualScore)
                        : scoring.currentManualScore;
            }

            const newCalculationCorrect = { ...studentData.calculationCorrect };
            if (currentRow.calculationPoints && currentRow.calculationPoints > 0) {
                newCalculationCorrect[currentRow.id] = scoring.calculationCorrect;
            }

            let newCellFeedback = [...studentData.cellFeedback];
            const feedbackKeyColumn = isExam ? 'manual' : scoring.selectedColumn;
            if (scoring.currentCellFeedback && feedbackKeyColumn) {
                const existingIdx = newCellFeedback.findIndex(
                    (f) => f.rowId === currentRow.id && f.columnId === feedbackKeyColumn
                );
                const entry = { rowId: currentRow.id, columnId: feedbackKeyColumn, feedback: scoring.currentCellFeedback };
                if (existingIdx >= 0) newCellFeedback[existingIdx] = entry;
                else newCellFeedback.push(entry);
            }

            const updatedValues = {
                selections: newSelections,
                rowScores: newRowScores,
                cellFeedback: newCellFeedback,
                generalFeedback: studentData.generalFeedback || scoring.generalFeedback,
                calculationCorrect: newCalculationCorrect,
                sessionStudentId: sessionStudentId || studentData.sessionStudentId,
                ...(explicitUpdates || {}),
            };

            scoring.updateStudentData(currentStudentName, updatedValues);
            session.setCompletedStudentCount((prev) => prev + 1);

            // Persist to backend
            const tempData = { ...studentData, ...updatedValues } as StudentGradingData;
            const { totalScore } = scoring.calculateStudentScore(currentStudentName, tempData);
            const status = scoring.getStudentStatus(currentStudentName, tempData);

            const gradedStudentPayload: GradedStudent = {
                id: studentData.sessionStudentId || `${currentStudentName}-${rubric.id}`,
                studentName: currentStudentName,
                selections: newSelections,
                rowScores: newRowScores,
                cellFeedback: newCellFeedback,
                calculationCorrect: newCalculationCorrect,
                generalFeedback: updatedValues.generalFeedback,
                className,
                totalScore,
                status: status ? status.status : 'development',
                statusLabel: status ? status.label : 'In ontwikkeling',
                gradedAt: new Date(),
                extraConditionsMet: updatedValues.extraConditionsMet,
                metRequirements: updatedValues.metRequirements,
                selectedRoute: updatedValues.selectedRoute,
                rubricVersion: updatedValues.rubricVersion,
                sessionStudentId: updatedValues.sessionStudentId,
                is_self_assessment: updatedValues.is_self_assessment,
            };

            await saveResult(rubric.id, gradedStudentPayload);

            // Branch A: first question — build student stack
            if (isFirstRow) {
                if (!studentOrder.includes(currentStudentName)) {
                    setStudentOrder((prev) => [...prev, currentStudentName]);
                }
                students.setNameInput('');
                students.setOpenCombobox(true);
                setCurrentStudentIndex((prev) => prev + 1);
            }
            // Branch B: subsequent questions — follow the stack
            else {
                const nextIndex = currentStudentIndex + 1;
                if (nextIndex >= studentOrder.length) {
                    toast({ title: 'Vraag afgerond!', description: 'Je hebt alle leerlingen voor deze vraag gehad.' });
                    moveToNextUnit();
                } else {
                    setCurrentStudentIndex(nextIndex);
                }
            }

            // Reset inputs for the next student
            scoring.setSelectedColumn(null);
            scoring.setCurrentManualScore(undefined);
            scoring.setCurrentCellFeedback('');
            scoring.setGeneralFeedback('');
            scoring.setCalculationCorrect(true);
        },
        [
            currentStudentName, scoring, students, isExam, currentRow,
            rubric.id, className, saveResult, isFirstRow, studentOrder,
            currentStudentIndex, moveToNextUnit, session, toast,
        ]
    );

    useEffect(() => {
        handleNextStudentRef.current = handleNextStudent;
    }, [handleNextStudent]);

    // ── Handler: handlePreviousStudent ─────────────────────────────────────
    const handlePreviousStudent = useCallback(() => {
        if (isFirstUnit && studentOrder.length === 0) return;
        if (currentStudentIndex > 0) {
            setCurrentStudentIndex((prev) => prev - 1);
            return;
        }
        if (currentStudentIndex === 0 && currentUnitIndex > 0) {
            const prevUnit = gradingUnits[currentUnitIndex - 1];
            const prevRowIndex = rubric.rows.findIndex((r) => r.id === prevUnit.rows[0].id);
            setCurrentRowIndex(prevRowIndex);
            setCurrentStudentIndex(studentOrder.length - 1);
        }
    }, [isFirstUnit, studentOrder, currentStudentIndex, currentUnitIndex, gradingUnits, rubric.rows]);

    // ── Handler: saveAllToCloud ────────────────────────────────────────────
    const saveAllToCloud = useCallback(async () => {
        await Promise.all(
            studentOrder.map(async (studentName) => {
                const data = scoring.studentsData.get(studentName);
                if (!data) return;
                const { totalScore } = scoring.calculateStudentScore(studentName);
                const status = scoring.getStudentStatus(studentName);
                const gradedStudent: GradedStudent = {
                    id: data.sessionStudentId || `${studentName}-${rubric.id}`,
                    studentName: data.studentName,
                    selections: data.selections,
                    rowScores: data.rowScores,
                    cellFeedback: data.cellFeedback,
                    calculationCorrect: data.calculationCorrect,
                    generalFeedback: data.generalFeedback,
                    className,
                    totalScore,
                    status: status ? status.status : 'development',
                    statusLabel: status ? status.label : 'In ontwikkeling',
                    gradedAt: new Date(),
                    extraConditionsMet: data.extraConditionsMet,
                    metRequirements: data.metRequirements,
                    selectedRoute: data.selectedRoute,
                    rubricVersion: data.rubricVersion,
                    sessionStudentId: data.sessionStudentId,
                    is_self_assessment: data.is_self_assessment,
                };
                addGradedStudent(rubric.id, gradedStudent);
                await saveResult(rubric.id, gradedStudent);
            })
        );
    }, [studentOrder, scoring, rubric.id, className, addGradedStudent, saveResult]);

    // ── Handler: handleFinishGrading ───────────────────────────────────────
    const handleFinishGrading = useCallback(async () => {
        await saveAllToCloud();
        await clearSession(rubric.id);
        toast({ title: 'Grading Finished', description: 'Results saved to database.' });
        navigate('/results');
    }, [saveAllToCloud, clearSession, rubric.id, toast, navigate]);

    // ── Handler: handleStartReview ─────────────────────────────────────────
    const handleStartReview = useCallback(async () => {
        await saveAllToCloud();
    }, [saveAllToCloud]);

    // ── Handler: handleSaveAndExit ─────────────────────────────────────────
    const handleSaveAndExit = useCallback(async (): Promise<void> => {
        const dataObj: Record<string, StudentGradingData> = {};
        scoring.studentsData.forEach((val, key) => { dataObj[key] = val; });
        const sessionState: GradingSessionState = {
            rubricId: rubric.id,
            currentRowIndex,
            studentOrder,
            currentStudentIndex,
            studentsData: dataObj,
            timestamp: Date.now(),
            completedStudentCount: session.completedStudentCount,
        };
        await exportGradingSession({ rubric, sessionState, initialStudentNames: students.activeStudentNames, className });
        toast({ title: 'Session Saved', description: 'Your progress has been downloaded as an Excel file.' });
        navigate('/');
    }, [rubric, currentRowIndex, studentOrder, currentStudentIndex, scoring.studentsData, session.completedStudentCount, students.activeStudentNames, className, toast, navigate]);

    // ── Handler: handleSessionChange (LVS class switch) ────────────────────
    const handleSessionChange = useCallback(
        async (classId: string) => {
            students.setSelectedSessionId(classId);
            if (classId === 'all') {
                students.setActiveStudentNames(initialStudentNames);
                students.setRoster([]);
                students.setStudentMap({});
                // Reset navigation + scoring
                setStudentOrder([]);
                setCurrentRowIndex(0);
                setCurrentStudentIndex(0);
                session.setCompletedStudentCount(0);
                scoring.setStudentsData(new Map());
                return;
            }

            const result = await students.fetchClassStudents(classId);
            if (!result) return;
            const { students: classStudents, names, studentMap } = result;

            students.setRoster(classStudents);
            students.setActiveStudentNames(names);
            students.setStudentMap(studentMap);

            const classNameValue = students.availableSessions.find((c) => c.id === classId)?.name || '';
            if (currentStudentName) {
                scoring.updateStudentData(currentStudentName, { className: classNameValue });
            }

            // Reset navigation + scoring for new class
            setStudentOrder([]);
            setCurrentRowIndex(0);
            setCurrentStudentIndex(0);
            session.setCompletedStudentCount(0);
            scoring.setStudentsData(new Map());

            if (names.length > 0) {
                students.setNameInput(names[0]);
                students.setOpenCombobox(false);
            } else {
                students.setNameInput('');
            }
        },
        [initialStudentNames, students, scoring, session, currentStudentName]
    );

    const handleClassCreated = useCallback(
        async (sessionId: string) => {
            const sessions = await students.fetchAvailableSessions();
            students.setAvailableSessions(sessions);
            handleSessionChange(sessionId);
        },
        [students, handleSessionChange]
    );

    // ── Keyboard shortcuts (Enter / Shift+Enter) ───────────────────────────
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Enter') return;
            if (e.shiftKey) {
                e.preventDefault();
                handlePreviousStudent();
                return;
            }
            if (isNextDisabled) return;
            e.preventDefault();
            handleNextStudent();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isNextDisabled, handleNextStudent, handlePreviousStudent]);

    // ── Return (public API — unchanged from original) ──────────────────────
    return {
        // Rubric info
        rubric,
        isExam,
        isMastery,
        className,

        // Navigation state
        currentRowIndex,
        currentRow,
        currentUnitIndex,
        currentUnit,
        gradingUnits,
        isFirstRow,
        isFirstUnit,
        isRowInRoute,

        // Student state
        currentStudentIndex,
        currentStudentName,
        currentStudentData,
        studentOrder,
        nameInput: students.nameInput,
        setNameInput: students.setNameInput,
        openCombobox: students.openCombobox,
        setOpenCombobox: students.setOpenCombobox,
        activeStudentNames: students.activeStudentNames,
        availableNames,
        totalStudents,

        // Grading input state
        selectedColumn: scoring.selectedColumn,
        currentManualScore: scoring.currentManualScore,
        setCurrentManualScore: scoring.setCurrentManualScore,
        calculationCorrect: scoring.calculationCorrect,
        setCalculationCorrect: scoring.setCalculationCorrect,
        currentCellFeedback: scoring.currentCellFeedback,
        setCurrentCellFeedback: scoring.setCurrentCellFeedback,
        generalFeedback: scoring.generalFeedback,
        setGeneralFeedback: scoring.setGeneralFeedback,
        studentsData: scoring.studentsData,

        // LVS state
        availableSessions: students.availableSessions,
        selectedSessionId: students.selectedSessionId,
        showCreateClassDialog: students.showCreateClassDialog,
        setShowCreateClassDialog: students.setShowCreateClassDialog,
        roster: students.roster,

        // Progress
        progressPercent,
        unitProgress,
        studentsGradedThisUnit,
        completedCells: scoring.completedCells,
        totalCells,

        // Autosave
        autosaveEnabled: session.autosaveEnabled,
        setAutosaveEnabled: session.setAutosaveEnabled,
        hasUnsavedChanges: session.hasUnsavedChanges,

        // UI state
        showCompletionDialog,
        setShowCompletionDialog,
        isNextDisabled,

        // Mastery
        getGoalStatus: scoring.getGoalStatus,
        currentConditionsCount: scoring.currentConditionsCount,
        requiredConditionsCount: scoring.requiredConditionsCount,

        // Handlers
        handleColumnSelect,
        handleNextStudent,
        handlePreviousStudent,
        handleToggleNotMade,
        handleSessionChange,
        handleClassCreated,
        handleSaveAndExit,
        handleFinishGrading,
        handleStartReview,
        handleSuggestionClick: students.handleSuggestionClick,
        handleUpdateStudentContext,
        handleMasteryRequirementToggle: scoring.handleMasteryRequirementToggle,
        handleHistoryEdit: scoring.handleHistoryEdit,
        toggleMasteryQuestion: scoring.toggleMasteryQuestion,
        toggleMasteryCondition: scoring.toggleMasteryCondition,
        moveToNextUnit,
        getCriteriaValue: scoring.getCriteriaValue,
        updateStudentData: scoring.updateStudentData,
        getStudentData: scoring.getStudentData,
    };
}
