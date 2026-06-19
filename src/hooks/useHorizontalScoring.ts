import { useState, useMemo, useCallback, useEffect } from 'react';
import { CellFeedback, Rubric, Threshold, StudentGradingData } from '@/types/rubric';
import { GradingUnit } from './useHorizontalGrading';

interface UseHorizontalScoringProps {
    rubric: Rubric;
    isExam: boolean;
    isMastery: boolean;
    currentStudentName: string;
    currentRow: Rubric['rows'][number] | undefined;
    currentUnit: GradingUnit;
    currentUnitIndex: number;
}

/**
 * Manages all grading data (the studentsData Map) and score calculations.
 * Owns: studentsData, selected column / manual score / feedback inputs.
 * Provides: student data CRUD, score calculation, threshold matching, mastery helpers.
 */
export function useHorizontalScoring({
    rubric,
    isExam,
    isMastery,
    currentStudentName,
    currentRow,
    currentUnit,
    currentUnitIndex,
}: UseHorizontalScoringProps) {
    const [studentsData, setStudentsData] = useState<Map<string, StudentGradingData>>(new Map());
    const [selectedColumn, setSelectedColumn] = useState<string | null>(null);
    const [currentManualScore, setCurrentManualScore] = useState<number | string | undefined>(undefined);
    const [calculationCorrect, setCalculationCorrect] = useState<boolean>(true);
    const [currentCellFeedback, setCurrentCellFeedback] = useState('');
    const [generalFeedback, setGeneralFeedback] = useState('');

    // ── Student data CRUD ──────────────────────────────────────────────────

    const getStudentData = useCallback(
        (name: string): StudentGradingData =>
            studentsData.get(name) || {
                studentName: name,
                selections: {},
                cellFeedback: [],
                generalFeedback: '',
                calculationCorrect: {},
            },
        [studentsData]
    );

    const updateStudentData = useCallback((name: string, updates: Partial<StudentGradingData>) => {
        setStudentsData((prev) => {
            const newMap = new Map(prev);
            const existing = newMap.get(name) || {
                studentName: name,
                selections: {},
                cellFeedback: [],
                generalFeedback: '',
                calculationCorrect: {},
            };
            newMap.set(name, { ...existing, ...updates });
            return newMap;
        });
    }, []);

    // ── Scoring calculations ───────────────────────────────────────────────

    const calculateStudentScore = useCallback(
        (studentName: string, overrideData?: StudentGradingData) => {
            const data = overrideData || studentsData.get(studentName);
            if (!data) return { totalScore: 0, rowScores: {} };

            const scoringMode = rubric.scoringMode || 'discrete';
            const rowScores: { [rowId: string]: number } = {};
            let total = 0;
            const route = data.selectedRoute || 'blue';

            rubric.rows.forEach((row) => {
                if (row.routes && !row.routes.includes(route)) {
                    rowScores[row.id] = 0;
                    return;
                }
                if (data.notMadeRows?.[row.id]) {
                    rowScores[row.id] = 0;
                    return;
                }

                if (isExam) {
                    const score = data.rowScores?.[row.id] || 0;
                    let rowPoints = score;
                    if (row.maxPoints && score > row.maxPoints) rowPoints = row.maxPoints;
                    if (row.calculationPoints && row.calculationPoints > 0) {
                        if (data.calculationCorrect?.[row.id] !== false) rowPoints += row.calculationPoints;
                    }
                    rowScores[row.id] = rowPoints;
                    total += rowPoints;
                    return;
                }

                if (isMastery) {
                    const score = data.rowScores?.[row.id] || 0;
                    rowScores[row.id] = score;
                    total += score;
                    return;
                }

                // Standard
                const selectedColumnId = data.selections[row.id];
                let rowPoints = 0;
                if (selectedColumnId) {
                    const idx = rubric.columns.findIndex((c) => c.id === selectedColumnId);
                    if (idx !== -1) {
                        if (scoringMode === 'cumulative') {
                            let cumulative = 0;
                            for (let i = 0; i <= idx; i++) cumulative += rubric.columns[i].points;
                            rowPoints = cumulative;
                        } else {
                            rowPoints = rubric.columns[idx].points;
                        }
                    }
                }
                if (row.calculationPoints && row.calculationPoints > 0) {
                    if (data.calculationCorrect?.[row.id] !== false) rowPoints += row.calculationPoints;
                }
                rowScores[row.id] = rowPoints;
                total += rowPoints;
            });

            return { totalScore: total, rowScores };
        },
        [rubric, studentsData, isExam, isMastery]
    );

    const getStudentStatus = useCallback(
        (studentName: string, overrideData?: StudentGradingData): Threshold | null => {
            const { totalScore } = calculateStudentScore(studentName, overrideData);
            const data = overrideData || studentsData.get(studentName);
            const lowestColumnId = rubric.columns[0]?.id;
            const hasLowestColumnSelected = data
                ? rubric.rows.some((row) => {
                      if (row.isBonus) return false;
                      if (isExam) return false;
                      return data.selections[row.id] === lowestColumnId;
                  })
                : false;

            const route = data?.selectedRoute;
            const activeThresholds =
                route && rubric.gradingScales?.[route]
                    ? rubric.gradingScales[route]!
                    : rubric.thresholds;

            const sorted = [...activeThresholds].sort((a, b) => b.min - a.min);
            for (const threshold of sorted) {
                const meetsScore =
                    threshold.max === null
                        ? totalScore >= threshold.min
                        : totalScore >= threshold.min && totalScore <= threshold.max;
                if (meetsScore) {
                    if (threshold.requiresNoLowest && hasLowestColumnSelected) continue;
                    return threshold;
                }
            }
            return activeThresholds[0] || null;
        },
        [rubric, studentsData, calculateStudentScore, isExam]
    );

    const getCriteriaValue = useCallback(
        (rowId: string, columnId: string) =>
            rubric.criteria.find((c) => c.rowId === rowId && c.columnId === columnId)?.description || '',
        [rubric.criteria]
    );

    // ── Progress ───────────────────────────────────────────────────────────

    const completedCells = useMemo(() => {
        let count = 0;
        studentsData.forEach((data) => {
            if (isExam || isMastery) {
                count += Object.keys(data.rowScores || {}).length;
            } else {
                // Standard: a row is done on column selection OR custom-points override;
                // union dedupes same-row writes when both are present.
                count += new Set([...Object.keys(data.selections), ...Object.keys(data.rowScores || {})]).size;
            }
        });
        return count;
    }, [studentsData, isExam, isMastery]);

    // ── Mastery helpers ────────────────────────────────────────────────────

    const currentStudentData: StudentGradingData = studentsData.get(currentStudentName) || {
        studentName: currentStudentName,
        selections: {},
        cellFeedback: [],
        generalFeedback: '',
        calculationCorrect: {},
        selectedRoute: 'blue',
        rubricVersion: 'A',
        notMadeRows: {},
    };

    const toggleMasteryQuestion = useCallback(
        (rowId: string) => {
            const currentScore = currentStudentData.rowScores?.[rowId] || 0;
            const newScore = currentScore > 0 ? 0 : 1;
            updateStudentData(currentStudentName, {
                rowScores: { ...currentStudentData.rowScores, [rowId]: newScore },
            });
        },
        [currentStudentData, currentStudentName, updateStudentData]
    );

    const toggleMasteryCondition = useCallback(
        (goalName: string, conditionIndex: number) => {
            const currentConditions = currentStudentData.extraConditionsMet?.[goalName] || {};
            const newConditions = { ...currentConditions, [conditionIndex]: !currentConditions[conditionIndex] };
            updateStudentData(currentStudentName, {
                extraConditionsMet: { ...currentStudentData.extraConditionsMet, [goalName]: newConditions },
            });
        },
        [currentStudentData, currentStudentName, updateStudentData]
    );

    const getGoalStatus = useCallback(() => {
        if (!isMastery) return null;
        const rule = currentUnit.rule;
        if (!rule) return null;
        const correctCount = currentUnit.rows.reduce(
            (sum, r) => sum + (currentStudentData.rowScores?.[r.id] || 0),
            0
        );
        const conditionsMet = currentStudentData.extraConditionsMet?.[currentUnit.id] || {};
        const conditionsMetCount = Object.values(conditionsMet).filter(Boolean).length;
        const requiredConditions =
            rule.minConditions !== undefined ? rule.minConditions : rule.extraConditions.length;
        const threshold = rule.threshold ?? Math.ceil(currentUnit.rows.length * 0.55);
        return correctCount >= threshold && conditionsMetCount >= requiredConditions;
    }, [currentStudentData, currentUnit, isMastery]);

    const currentConditionsCount = useMemo(() => {
        if (!isMastery || !currentUnit.rule) return 0;
        const conditionsMet = currentStudentData.extraConditionsMet?.[currentUnit.id] || {};
        return Object.values(conditionsMet).filter(Boolean).length;
    }, [currentStudentData, currentUnit, isMastery]);

    const requiredConditionsCount =
        isMastery && currentUnit.rule
            ? currentUnit.rule.minConditions !== undefined
                ? currentUnit.rule.minConditions
                : currentUnit.rule.extraConditions.length
            : 0;

    const handleMasteryRequirementToggle = useCallback(
        (rowId: string, req: string, checked: boolean) => {
            const currentReqs = currentStudentData.metRequirements?.[rowId] || [];
            const newReqs = checked
                ? [...currentReqs, ...(currentReqs.includes(req) ? [] : [req])]
                : currentReqs.filter((r) => r !== req);
            const newMetRequirements = { ...currentStudentData.metRequirements, [rowId]: newReqs };
            const row = rubric.rows.find((r) => r.id === rowId);
            const minReq = row?.minRequirements || 1;
            const newScore = newReqs.length >= minReq ? 1 : 0;
            updateStudentData(currentStudentName, {
                metRequirements: newMetRequirements,
                rowScores: { ...currentStudentData.rowScores, [rowId]: newScore },
            });
        },
        [currentStudentData, currentStudentName, updateStudentData, rubric.rows]
    );

    // ── History editing ────────────────────────────────────────────────────

    const handleHistoryEdit = useCallback(
        (histRowId: string, val: string | number, fb?: string, correct?: boolean) => {
            const data = getStudentData(currentStudentName);
            const updates: Partial<StudentGradingData> = {};

            if (isExam) {
                updates.rowScores = { ...data.rowScores, [histRowId]: val as number };
            } else {
                updates.selections = { ...data.selections, [histRowId]: val as string };
            }

            if (fb !== undefined) {
                const newCellFeedback = [...(data.cellFeedback || [])];
                const keyCol = isExam ? 'manual' : (val as string);
                const idx = newCellFeedback.findIndex((f) => f.rowId === histRowId);
                const entry: CellFeedback = { rowId: histRowId, columnId: keyCol, feedback: fb };
                if (idx >= 0) {
                    newCellFeedback[idx] = entry;
                } else {
                    newCellFeedback.push(entry);
                }
                updates.cellFeedback = newCellFeedback;
            }

            const histRow = rubric.rows.find((r) => r.id === histRowId);
            if (correct !== undefined && histRow?.calculationPoints) {
                updates.calculationCorrect = { ...data.calculationCorrect, [histRowId]: correct };
            }

            updateStudentData(currentStudentName, updates);
        },
        [currentStudentName, getStudentData, isExam, rubric.rows, updateStudentData]
    );

    // ── Effect: Initialise inputs when current student/row changes ─────────

    useEffect(() => {
        if (currentStudentName && currentRow) {
            const data = getStudentData(currentStudentName);
            const existingVal = data.calculationCorrect?.[currentRow.id];
            setCalculationCorrect(existingVal !== undefined ? existingVal : true);
            setCurrentManualScore(
                data.rowScores?.[currentRow.id] !== undefined ? data.rowScores[currentRow.id] : undefined
            );
        }
    }, [currentStudentName, currentRow, getStudentData]);

    return {
        // Data
        studentsData,
        setStudentsData,
        currentStudentData,

        // Input state
        selectedColumn,
        setSelectedColumn,
        currentManualScore,
        setCurrentManualScore,
        calculationCorrect,
        setCalculationCorrect,
        currentCellFeedback,
        setCurrentCellFeedback,
        generalFeedback,
        setGeneralFeedback,

        // Progress
        completedCells,

        // CRUD
        getStudentData,
        updateStudentData,

        // Scoring
        calculateStudentScore,
        getStudentStatus,
        getCriteriaValue,

        // Mastery
        toggleMasteryQuestion,
        toggleMasteryCondition,
        getGoalStatus,
        currentConditionsCount,
        requiredConditionsCount,
        handleMasteryRequirementToggle,

        // History
        handleHistoryEdit,
    };
}
