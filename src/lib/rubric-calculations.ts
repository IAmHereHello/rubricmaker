// Scoring logic moved here to be shared between Grading Views and Reviews
import { Rubric, GradedStudent, StudentGradingData } from '@/types/rubric';

/**
 * Pure score calculation for the vertical GradingView.
 * Handles standard (column-selection), mastery (binary), and exam (manual) modes.
 */
export function calculateGradingScore(
    rubric: Rubric,
    selections: { [rowId: string]: string },
    manualScores: { [rowId: string]: number | string },
    isExam: boolean,
    isMastery: boolean
): { totalScore: number; rowScores: { [rowId: string]: number } } {
    const rowScores: { [rowId: string]: number } = {};
    let total = 0;

    if (isExam) {
        rubric.rows.forEach((row) => {
            let score = typeof manualScores[row.id] === 'string'
                ? parseFloat(manualScores[row.id] as string) || 0
                : (manualScores[row.id] as number) || 0;
            if (row.maxPoints && score > row.maxPoints) score = row.maxPoints;
            rowScores[row.id] = score;
            total += score;
        });
    } else if (isMastery) {
        rubric.rows.forEach((row) => {
            const score = typeof manualScores[row.id] === 'string'
                ? parseFloat(manualScores[row.id] as string) || 0
                : (manualScores[row.id] as number) || 0;
            rowScores[row.id] = score;
            total += score;
        });
    } else {
        const scoringMode = rubric.scoringMode || 'discrete';
        rubric.rows.forEach((row) => {
            const selectedColumnId = selections[row.id];
            if (selectedColumnId) {
                const idx = rubric.columns.findIndex((c) => c.id === selectedColumnId);
                if (idx !== -1) {
                    if (scoringMode === 'cumulative') {
                        let cumulative = 0;
                        for (let i = 0; i <= idx; i++) cumulative += rubric.columns[i].points;
                        rowScores[row.id] = cumulative;
                        total += cumulative;
                    } else {
                        const pts = rubric.columns[idx].points;
                        rowScores[row.id] = pts;
                        total += pts;
                    }
                }
            } else {
                rowScores[row.id] = 0;
            }
        });
    }

    return { totalScore: total, rowScores };
}

export interface StudentStats {
    totalScore: number;
    percentage: number;
    statusLabel: string;
    status: 'development' | 'mastered' | 'expert';
}

export function calculateStudentScore(rubric: Rubric, grades: GradedStudent | StudentGradingData): StudentStats {
    let totalScore = 0;
    const isExam = rubric.type === 'exam';

    // Parse the input 'grades' structure which might vary between 'GradedStudent' (saved) and 'StudentGradingData' (session)
    // We want a normalized format: { [rowId]: { selectedColumnId, manualScore, calculationCallback } }
    // OR we just iterate the rubric rows and look up whatever structure is passed.

    // Let's assume the passed `grades` object is the unified `StudentGradingData` style or we handle both.
    // For ReviewSessionView, we made a `workingStudent` object with a `grades` property that maps rowId -> grade details.

    rubric.rows.forEach(row => {
        const selectedColId = grades?.selections?.[row.id];
        const manualScore = grades?.rowScores?.[row.id];
        const calcCorrect = grades?.calculationCorrect?.[row.id] ?? true;

        let rowPoints = 0;

        if (isExam) {
            // Exam: Use manual score if present
            if (manualScore !== undefined) {
                rowPoints = typeof manualScore === 'string' ? parseFloat(manualScore) : manualScore;
            }
        } else {
            // Standard Rubric: Use selected column points
            if (selectedColId) {
                const col = rubric.columns.find(c => c.id === selectedColId);
                if (col) {
                    rowPoints = col.points;
                }
            }
        }

        // Add Calculation Points (only if row has them and they were awarded)
        if (row.calculationPoints && calcCorrect) {
            // Only add if we actually have a score/selection for this row? 
            // Logic in HorizontalView was: `(selectedColumn || (isExam && currentManualScore !== undefined))`
            if (selectedColId || manualScore !== undefined) {
                rowPoints += row.calculationPoints;
            }
        }

        totalScore += rowPoints;
    });

    const totalPossible = rubric.totalPossiblePoints || 100; // avoid div/0
    const percentage = Math.round((totalScore / totalPossible) * 100);

    // Status / Grade Label
    // This logic duplicates `getStudentStatus` in other files.
    // Ideally we centralize threshold logic too.
    let statusLabel = 'N/A';
    let status: 'development' | 'mastered' | 'expert' = 'development';

    if (rubric.thresholds && rubric.thresholds.length > 0) {
        const matched = rubric.thresholds.find(t => {
            if (totalScore < t.min) return false;
            if (t.max !== null && totalScore > t.max) return false;
            return true;
        });

        if (matched) {
            statusLabel = matched.label;
            status = matched.status;
        }
    }

    return {
        totalScore,
        percentage,
        statusLabel,
        status
    };
}
