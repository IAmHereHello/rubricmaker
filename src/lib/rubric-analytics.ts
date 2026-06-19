import { GradedStudent, Rubric, Row } from '@/types/rubric';

export type AnalyticsStudent = GradedStudent & {
  notMadeRows?: { [rowId: string]: boolean };
};

export interface AnalyticsOptions {
  includeBonus?: boolean;
  includeSelfAssessment?: boolean;
  /** Fraction 0..1 of maxPoints required to count as "correct". Default 1.0. */
  threshold?: number;
}

export type ClassAverageResult = {
  mean: number;
  median: number;
  stdev: number;
  min: number;
  max: number;
  n: number;
};

export type HardestQuestion = { rowId: string; avgPercent: number };

type PerRowAvgEntry = { avgPoints: number; avgPercent: number; maxPoints: number; n: number };
type PerRowCorrectEntry = { correctCount: number; total: number; percent: number };
type PerRowColDistEntry = { counts: Record<string, number>; mostPicked: string | null };
type PerRowMasteryEntry = { masteredCount: number; total: number; percent: number };
type PerCalcEntry = { correctRate: number };

// Coerce row score/total to number; returns null when ungraded (missing, empty, non-finite).
function toFinite(v: number | string | undefined | null): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function applyStudentFilters(
  students: AnalyticsStudent[],
  includeSelfAssessment: boolean,
): AnalyticsStudent[] {
  if (includeSelfAssessment) return students;
  return students.filter((s) => !s.is_self_assessment);
}

function applicableRows(rubric: Rubric, includeBonus: boolean): Row[] {
  if (includeBonus) return rubric.rows;
  return rubric.rows.filter((r) => !r.isBonus);
}

/**
 * Per-question average points and percentage (exam / mastery-exam).
 * Bonus rows excluded by default. notMadeRows and self-assessments respected.
 * Missing rowScores[rowId] → excluded from denominator (not counted as 0).
 */
export function perQuestionAverage(
  rubric: Rubric,
  students: AnalyticsStudent[],
  options: AnalyticsOptions = {},
): Record<string, PerRowAvgEntry> {
  const { includeBonus = false, includeSelfAssessment = false } = options;
  const filtered = applyStudentFilters(students, includeSelfAssessment);
  const rows = applicableRows(rubric, includeBonus);

  const result: Record<string, PerRowAvgEntry> = {};
  for (const row of rows) {
    const maxPts = row.maxPoints ?? 0;
    let sum = 0;
    let n = 0;

    for (const s of filtered) {
      if (s.notMadeRows?.[row.id]) continue;
      const score = toFinite(s.rowScores?.[row.id]);
      if (score === null) continue;
      sum += score;
      n++;
    }

    result[row.id] = {
      avgPoints: n > 0 ? sum / n : 0,
      avgPercent: n > 0 && maxPts > 0 ? sum / n / maxPts : 0,
      maxPoints: maxPts,
      n,
    };
  }
  return result;
}

/**
 * Same shape as perQuestionAverage but restricted to bonus rows only.
 * Use alongside perQuestionAverage (which excludes bonus by default).
 */
export function perQuestionAverageBonusBreakdown(
  rubric: Rubric,
  students: AnalyticsStudent[],
  options: AnalyticsOptions = {},
): Record<string, PerRowAvgEntry> {
  const { includeSelfAssessment = false } = options;
  const filtered = applyStudentFilters(students, includeSelfAssessment);
  const bonusRows = rubric.rows.filter((r) => r.isBonus);

  const result: Record<string, PerRowAvgEntry> = {};
  for (const row of bonusRows) {
    const maxPts = row.maxPoints ?? 0;
    let sum = 0;
    let n = 0;

    for (const s of filtered) {
      if (s.notMadeRows?.[row.id]) continue;
      const score = toFinite(s.rowScores?.[row.id]);
      if (score === null) continue;
      sum += score;
      n++;
    }

    result[row.id] = {
      avgPoints: n > 0 ? sum / n : 0,
      avgPercent: n > 0 && maxPts > 0 ? sum / n / maxPts : 0,
      maxPoints: maxPts,
      n,
    };
  }
  return result;
}

/**
 * Per-question "correct" rate (exam).
 * "Correct" = rowScore >= threshold * maxPoints (threshold defaults to 1.0).
 */
export function perQuestionCorrectRate(
  rubric: Rubric,
  students: AnalyticsStudent[],
  options: AnalyticsOptions = {},
): Record<string, PerRowCorrectEntry> {
  const { includeBonus = false, includeSelfAssessment = false, threshold = 1.0 } = options;
  const filtered = applyStudentFilters(students, includeSelfAssessment);
  const rows = applicableRows(rubric, includeBonus);

  const result: Record<string, PerRowCorrectEntry> = {};
  for (const row of rows) {
    const maxPts = row.maxPoints ?? 0;
    let correctCount = 0;
    let total = 0;

    for (const s of filtered) {
      if (s.notMadeRows?.[row.id]) continue;
      const score = toFinite(s.rowScores?.[row.id]);
      if (score === null) continue;
      total++;
      if (score >= threshold * maxPts) correctCount++;
    }

    result[row.id] = {
      correctCount,
      total,
      percent: total > 0 ? correctCount / total : 0,
    };
  }
  return result;
}

/**
 * Per-row column selection distribution (standard assignment with columns).
 * Missing selections[rowId] → excluded (not counted as any column).
 */
export function perRowColumnDistribution(
  rubric: Rubric,
  students: AnalyticsStudent[],
  options: AnalyticsOptions = {},
): Record<string, PerRowColDistEntry> {
  const { includeBonus = false, includeSelfAssessment = false } = options;
  const filtered = applyStudentFilters(students, includeSelfAssessment);
  const rows = applicableRows(rubric, includeBonus);

  const result: Record<string, PerRowColDistEntry> = {};
  for (const row of rows) {
    const counts: Record<string, number> = {};
    for (const col of rubric.columns) counts[col.id] = 0;

    for (const s of filtered) {
      if (s.notMadeRows?.[row.id]) continue;
      const colId = s.selections?.[row.id];
      if (!colId) continue;
      if (colId in counts) counts[colId]++;
    }

    let mostPicked: string | null = null;
    let maxCount = 0;
    for (const [colId, count] of Object.entries(counts)) {
      if (count > maxCount) {
        maxCount = count;
        mostPicked = colId;
      }
    }
    if (maxCount === 0) mostPicked = null;

    result[row.id] = { counts, mostPicked };
  }
  return result;
}

/**
 * Per-row mastery rate (mastery rubric).
 * Mastered = metRequirements[rowId].length >= row.minRequirements.
 * Missing metRequirements[rowId] → excluded from denominator.
 */
export function perRowMasteryRate(
  rubric: Rubric,
  students: AnalyticsStudent[],
  options: AnalyticsOptions = {},
): Record<string, PerRowMasteryEntry> {
  const { includeBonus = false, includeSelfAssessment = false } = options;
  const filtered = applyStudentFilters(students, includeSelfAssessment);
  const rows = applicableRows(rubric, includeBonus);

  const result: Record<string, PerRowMasteryEntry> = {};
  for (const row of rows) {
    const minReq = row.minRequirements ?? 0;
    let masteredCount = 0;
    let total = 0;

    for (const s of filtered) {
      if (s.notMadeRows?.[row.id]) continue;
      const metReqs = s.metRequirements?.[row.id];
      if (metReqs === undefined) continue;
      total++;
      if (metReqs.length >= minReq) masteredCount++;
    }

    result[row.id] = {
      masteredCount,
      total,
      percent: total > 0 ? masteredCount / total : 0,
    };
  }
  return result;
}

/**
 * Per-row calculation-point correct rate (exam rows with calculationPoints > 0).
 * Uses calculationCorrect[rowId]; undefined → excluded from denominator.
 */
export function perCalculationPointRate(
  rubric: Rubric,
  students: AnalyticsStudent[],
  options: AnalyticsOptions = {},
): Record<string, PerCalcEntry> {
  const { includeBonus = false, includeSelfAssessment = false } = options;
  const filtered = applyStudentFilters(students, includeSelfAssessment);
  const calcRows = rubric.rows.filter(
    (r) => (r.calculationPoints ?? 0) > 0 && (includeBonus || !r.isBonus),
  );

  const result: Record<string, PerCalcEntry> = {};
  for (const row of calcRows) {
    let correctCount = 0;
    let total = 0;

    for (const s of filtered) {
      if (s.notMadeRows?.[row.id]) continue;
      const calcCorrect = s.calculationCorrect?.[row.id];
      if (calcCorrect === undefined) continue;
      total++;
      if (calcCorrect) correctCount++;
    }

    result[row.id] = {
      correctRate: total > 0 ? correctCount / total : 0,
    };
  }
  return result;
}

/**
 * Class-level aggregate over totalScore / totalPossiblePoints (ratios 0..1).
 * Population stdev. Median of even-length set = mean of two middle values.
 * Returns zeroed shape (no NaN) when students is empty or totalPossiblePoints = 0.
 */
export function classAverage(
  rubric: Rubric,
  students: AnalyticsStudent[],
  options: AnalyticsOptions = {},
): ClassAverageResult {
  const { includeSelfAssessment = false } = options;
  const filtered = applyStudentFilters(students, includeSelfAssessment);
  const totalPossible = rubric.totalPossiblePoints;
  const empty: ClassAverageResult = { mean: 0, median: 0, stdev: 0, min: 0, max: 0, n: 0 };

  if (totalPossible <= 0) return empty;

  const ratios: number[] = [];
  for (const s of filtered) {
    const score = toFinite(s.totalScore);
    if (score === null) continue;
    ratios.push(score / totalPossible);
  }

  const n = ratios.length;
  if (n === 0) return empty;

  const mean = ratios.reduce((a, b) => a + b, 0) / n;
  const sorted = [...ratios].sort((a, b) => a - b);
  const median =
    n % 2 === 1
      ? sorted[Math.floor(n / 2)]
      : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;

  const variance = ratios.reduce((acc, r) => acc + r * r, 0) / n - mean * mean;
  const stdev = Math.sqrt(Math.max(0, variance));

  return { mean, median, stdev, min: sorted[0], max: sorted[n - 1], n };
}

/**
 * Returns the n hardest questions (lowest avgPercent) from a perQuestionAverage result.
 * Sorted ascending by avgPercent. Returns [] when input is empty.
 */
export function hardestQuestions(
  perQuestionAverageResult: Record<string, PerRowAvgEntry>,
  n = 3,
): HardestQuestion[] {
  const entries = Object.entries(perQuestionAverageResult);
  if (entries.length === 0) return [];
  return entries
    .map(([rowId, data]) => ({ rowId, avgPercent: data.avgPercent }))
    .sort((a, b) => a.avgPercent - b.avgPercent)
    .slice(0, n);
}
