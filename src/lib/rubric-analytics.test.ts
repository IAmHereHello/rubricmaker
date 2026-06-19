import { describe, it, expect } from 'vitest';
import type { Rubric, GradedStudent } from '@/types/rubric';
import {
  perQuestionAverage,
  perQuestionAverageBonusBreakdown,
  perQuestionCorrectRate,
  perRowColumnDistribution,
  perRowMasteryRate,
  perCalculationPointRate,
  classAverage,
  hardestQuestions,
  AnalyticsStudent,
} from './rubric-analytics';

// ── Fixture helpers ────────────────────────────────────────────────────────────

function makeRubric(overrides: Partial<Rubric>): Rubric {
  return {
    id: 'r1',
    name: 'Test',
    type: 'assignment',
    scoringMode: 'discrete',
    columns: [],
    rows: [],
    criteria: [],
    thresholds: [],
    totalPossiblePoints: 0,
    gradedStudents: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeStudent(overrides: Partial<GradedStudent> & { notMadeRows?: Record<string, boolean> } = {}): AnalyticsStudent {
  return {
    id: 's1',
    studentName: 'Test Student',
    selections: {},
    cellFeedback: [],
    generalFeedback: '',
    totalScore: 0,
    status: 'development',
    statusLabel: 'Onvoldoende',
    gradedAt: new Date(),
    ...overrides,
  };
}

const EXAM_RUBRIC = makeRubric({
  type: 'exam',
  rows: [
    { id: 'row-wk-1', name: 'Opgave 1', maxPoints: 6, calculationPoints: 2 },
    { id: 'row-wk-2', name: 'Opgave 2', maxPoints: 8 },
    { id: 'row-wk-3', name: 'Opgave 3', maxPoints: 5, calculationPoints: 3 },
  ],
  totalPossiblePoints: 24,
});

const STANDARD_RUBRIC = makeRubric({
  type: 'assignment',
  gradingMethod: 'points',
  columns: [
    { id: 'col-1', name: 'Onvoldoende', points: 0 },
    { id: 'col-2', name: 'Voldoende',   points: 5 },
    { id: 'col-3', name: 'Goed',        points: 8 },
  ],
  rows: [
    { id: 'row-ea-1', name: 'Inhoud' },
    { id: 'row-ea-2', name: 'Structuur' },
  ],
  totalPossiblePoints: 16,
});

const MASTERY_RUBRIC = makeRubric({
  type: 'assignment',
  gradingMethod: 'mastery',
  columns: [],
  rows: [
    {
      id: 'row-sv-1', name: 'Uitspraak',
      requirements: ['Verstaanbaar', 'Goede intonatie', 'Duidelijk tempo'],
      minRequirements: 2,
    },
    {
      id: 'row-sv-2', name: 'Woordenschat',
      requirements: ['Gevarieerd vocabulaire', 'Weinig fouten'],
      minRequirements: 1,
    },
  ],
  totalPossiblePoints: 2,
});

// ── perQuestionAverage ─────────────────────────────────────────────────────────

describe('perQuestionAverage', () => {
  it('computes correct averages for exam rubric', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({ studentName: 'A', rowScores: { 'row-wk-1': 6, 'row-wk-2': 8, 'row-wk-3': 4 } }),
      makeStudent({ studentName: 'B', rowScores: { 'row-wk-1': 4, 'row-wk-2': 6, 'row-wk-3': 2 } }),
    ];
    const result = perQuestionAverage(EXAM_RUBRIC, students);
    expect(result['row-wk-1'].avgPoints).toBeCloseTo(5);
    expect(result['row-wk-1'].avgPercent).toBeCloseTo(5 / 6);
    expect(result['row-wk-1'].maxPoints).toBe(6);
    expect(result['row-wk-1'].n).toBe(2);
    expect(result['row-wk-2'].avgPoints).toBeCloseTo(7);
    expect(result['row-wk-3'].avgPoints).toBeCloseTo(3);
  });

  it('empty students → all rows present with n:0, no NaN', () => {
    const result = perQuestionAverage(EXAM_RUBRIC, []);
    for (const rowId of ['row-wk-1', 'row-wk-2', 'row-wk-3']) {
      expect(result[rowId].n).toBe(0);
      expect(Number.isNaN(result[rowId].avgPoints)).toBe(false);
      expect(Number.isNaN(result[rowId].avgPercent)).toBe(false);
      expect(result[rowId].avgPoints).toBe(0);
      expect(result[rowId].avgPercent).toBe(0);
    }
  });

  it('excludes bonus rows by default, includes with includeBonus:true', () => {
    const rubric = makeRubric({
      type: 'exam',
      rows: [
        { id: 'row-regular', name: 'Q1', maxPoints: 5 },
        { id: 'row-bonus',   name: 'QB', maxPoints: 2, isBonus: true },
      ],
      totalPossiblePoints: 5,
    });
    const students = [
      makeStudent({ rowScores: { 'row-regular': 4, 'row-bonus': 1 } }),
    ];
    const withoutBonus = perQuestionAverage(rubric, students);
    expect('row-regular' in withoutBonus).toBe(true);
    expect('row-bonus' in withoutBonus).toBe(false);

    const withBonus = perQuestionAverage(rubric, students, { includeBonus: true });
    expect('row-bonus' in withBonus).toBe(true);
    expect(withBonus['row-bonus'].avgPoints).toBe(1);
  });

  it('notMadeRows: student excluded from that row\'s denominator only', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({ studentName: 'Graded', rowScores: { 'row-wk-1': 6, 'row-wk-2': 4 } }),
      makeStudent({
        studentName: 'Tijs',
        rowScores: { 'row-wk-1': 0, 'row-wk-2': 4 },
        notMadeRows: { 'row-wk-1': true },
      }),
    ];
    const result = perQuestionAverage(EXAM_RUBRIC, students);
    // row-wk-1: Tijs excluded → n=1, avg=6
    expect(result['row-wk-1'].n).toBe(1);
    expect(result['row-wk-1'].avgPoints).toBeCloseTo(6);
    // row-wk-2: both included → n=2, avg=4
    expect(result['row-wk-2'].n).toBe(2);
    expect(result['row-wk-2'].avgPoints).toBeCloseTo(4);
  });

  it('self-assessment students excluded by default, included with flag', () => {
    const regular = makeStudent({ studentName: 'Regular', rowScores: { 'row-wk-1': 6 } });
    const self = makeStudent({ studentName: 'Self', rowScores: { 'row-wk-1': 0 }, is_self_assessment: true });
    const students = [regular, self];

    const defaultResult = perQuestionAverage(EXAM_RUBRIC, students);
    expect(defaultResult['row-wk-1'].n).toBe(1);
    expect(defaultResult['row-wk-1'].avgPoints).toBeCloseTo(6);

    const includedResult = perQuestionAverage(EXAM_RUBRIC, students, { includeSelfAssessment: true });
    expect(includedResult['row-wk-1'].n).toBe(2);
    expect(includedResult['row-wk-1'].avgPoints).toBeCloseTo(3);
  });

  it('missing rowScores entry → treated as ungraded (not zero)', () => {
    const students = [
      makeStudent({ rowScores: { 'row-wk-1': 4 } }), // row-wk-2 missing
    ];
    const result = perQuestionAverage(EXAM_RUBRIC, students);
    expect(result['row-wk-1'].n).toBe(1);
    expect(result['row-wk-2'].n).toBe(0); // missing → ungraded, excluded
  });
});

// ── perQuestionAverageBonusBreakdown ─────────────────────────────────────────

describe('perQuestionAverageBonusBreakdown', () => {
  const rubric = makeRubric({
    type: 'exam',
    rows: [
      { id: 'row-regular', name: 'Q1', maxPoints: 5 },
      { id: 'row-bonus',   name: 'QB', maxPoints: 2, isBonus: true },
    ],
    totalPossiblePoints: 5,
  });

  it('returns only bonus rows', () => {
    const students = [makeStudent({ rowScores: { 'row-regular': 4, 'row-bonus': 1 } })];
    const result = perQuestionAverageBonusBreakdown(rubric, students);
    expect('row-bonus' in result).toBe(true);
    expect('row-regular' in result).toBe(false);
    expect(result['row-bonus'].avgPoints).toBe(1);
    expect(result['row-bonus'].maxPoints).toBe(2);
  });

  it('empty students → bonus row present with n:0, no NaN', () => {
    const result = perQuestionAverageBonusBreakdown(rubric, []);
    expect(result['row-bonus'].n).toBe(0);
    expect(Number.isNaN(result['row-bonus'].avgPercent)).toBe(false);
    expect(result['row-bonus'].avgPercent).toBe(0);
  });

  it('no bonus rows → empty result', () => {
    const result = perQuestionAverageBonusBreakdown(EXAM_RUBRIC, []);
    expect(Object.keys(result)).toHaveLength(0);
  });
});

// ── perQuestionCorrectRate ────────────────────────────────────────────────────

describe('perQuestionCorrectRate', () => {
  it('full score counts as correct at default threshold 1.0', () => {
    const students = [
      makeStudent({ studentName: 'A', rowScores: { 'row-wk-1': 6, 'row-wk-2': 8 } }), // both max
      makeStudent({ studentName: 'B', rowScores: { 'row-wk-1': 3, 'row-wk-2': 8 } }), // Q1 partial
    ];
    const result = perQuestionCorrectRate(EXAM_RUBRIC, students);
    expect(result['row-wk-1'].correctCount).toBe(1); // only A scored max
    expect(result['row-wk-1'].total).toBe(2);
    expect(result['row-wk-1'].percent).toBeCloseTo(0.5);
    expect(result['row-wk-2'].correctCount).toBe(2); // both scored max
    expect(result['row-wk-2'].percent).toBeCloseTo(1.0);
  });

  it('custom threshold: 0.5 means half-credit counts as correct', () => {
    const students = [
      makeStudent({ rowScores: { 'row-wk-1': 3 } }), // 3/6 = 0.5 → correct at threshold 0.5
    ];
    const result = perQuestionCorrectRate(EXAM_RUBRIC, students, { threshold: 0.5 });
    expect(result['row-wk-1'].correctCount).toBe(1);
  });

  it('empty students → n:0, no NaN', () => {
    const result = perQuestionCorrectRate(EXAM_RUBRIC, []);
    for (const rowId of ['row-wk-1', 'row-wk-2', 'row-wk-3']) {
      expect(result[rowId].total).toBe(0);
      expect(Number.isNaN(result[rowId].percent)).toBe(false);
      expect(result[rowId].percent).toBe(0);
    }
  });

  it('notMadeRows: excluded from correct-rate denominator', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({ studentName: 'A', rowScores: { 'row-wk-1': 6 } }),
      makeStudent({
        studentName: 'Tijs',
        rowScores: { 'row-wk-1': 0 },
        notMadeRows: { 'row-wk-1': true },
      }),
    ];
    const result = perQuestionCorrectRate(EXAM_RUBRIC, students);
    expect(result['row-wk-1'].total).toBe(1);
    expect(result['row-wk-1'].correctCount).toBe(1);
    expect(result['row-wk-1'].percent).toBeCloseTo(1.0);
  });

  it('self-assessment excluded by default', () => {
    const students = [
      makeStudent({ rowScores: { 'row-wk-1': 6 }, is_self_assessment: true }),
      makeStudent({ studentName: 'B', rowScores: { 'row-wk-1': 6 } }),
    ];
    const result = perQuestionCorrectRate(EXAM_RUBRIC, students);
    expect(result['row-wk-1'].total).toBe(1);
  });
});

// ── perRowColumnDistribution ──────────────────────────────────────────────────

describe('perRowColumnDistribution', () => {
  it('counts selections per column and identifies mostPicked', () => {
    const students = [
      makeStudent({ studentName: 'A', selections: { 'row-ea-1': 'col-3', 'row-ea-2': 'col-2' } }),
      makeStudent({ studentName: 'B', selections: { 'row-ea-1': 'col-3', 'row-ea-2': 'col-1' } }),
      makeStudent({ studentName: 'C', selections: { 'row-ea-1': 'col-2', 'row-ea-2': 'col-2' } }),
    ];
    const result = perRowColumnDistribution(STANDARD_RUBRIC, students);
    expect(result['row-ea-1'].counts['col-3']).toBe(2);
    expect(result['row-ea-1'].counts['col-2']).toBe(1);
    expect(result['row-ea-1'].mostPicked).toBe('col-3');
    expect(result['row-ea-2'].counts['col-2']).toBe(2);
    expect(result['row-ea-2'].mostPicked).toBe('col-2');
  });

  it('empty students → zeroed counts, mostPicked:null, no NaN', () => {
    const result = perRowColumnDistribution(STANDARD_RUBRIC, []);
    for (const rowId of ['row-ea-1', 'row-ea-2']) {
      expect(result[rowId].mostPicked).toBeNull();
      for (const colId of ['col-1', 'col-2', 'col-3']) {
        expect(result[rowId].counts[colId]).toBe(0);
      }
    }
  });

  it('missing selection → excluded from distribution', () => {
    const students = [
      makeStudent({ selections: { 'row-ea-1': 'col-2' } }), // row-ea-2 missing
    ];
    const result = perRowColumnDistribution(STANDARD_RUBRIC, students);
    expect(result['row-ea-1'].counts['col-2']).toBe(1);
    expect(result['row-ea-2'].mostPicked).toBeNull(); // no graded selections
  });

  it('notMadeRows: excluded from that row\'s distribution', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({ studentName: 'A', selections: { 'row-ea-1': 'col-3' } }),
      makeStudent({
        studentName: 'B',
        selections: { 'row-ea-1': 'col-1' },
        notMadeRows: { 'row-ea-1': true },
      }),
    ];
    const result = perRowColumnDistribution(STANDARD_RUBRIC, students);
    expect(result['row-ea-1'].counts['col-3']).toBe(1);
    expect(result['row-ea-1'].counts['col-1']).toBe(0);
    expect(result['row-ea-1'].mostPicked).toBe('col-3');
  });

  it('self-assessment excluded by default', () => {
    const students = [
      makeStudent({ selections: { 'row-ea-1': 'col-1' }, is_self_assessment: true }),
      makeStudent({ studentName: 'B', selections: { 'row-ea-1': 'col-3' } }),
    ];
    const result = perRowColumnDistribution(STANDARD_RUBRIC, students);
    expect(result['row-ea-1'].counts['col-1']).toBe(0);
    expect(result['row-ea-1'].counts['col-3']).toBe(1);
  });
});

// ── perRowMasteryRate ─────────────────────────────────────────────────────────

describe('perRowMasteryRate', () => {
  it('mastered iff met requirements >= minRequirements', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({
        studentName: 'Femke',
        metRequirements: {
          'row-sv-1': ['Verstaanbaar', 'Goede intonatie', 'Duidelijk tempo'], // 3 >= 2 → mastered
          'row-sv-2': ['Gevarieerd vocabulaire', 'Weinig fouten'],           // 2 >= 1 → mastered
        },
      }),
      makeStudent({
        studentName: 'Lars',
        metRequirements: {
          'row-sv-1': [],    // 0 >= 2 → NOT mastered
          'row-sv-2': [],    // 0 >= 1 → NOT mastered
        },
      }),
      makeStudent({
        studentName: 'Nina',
        metRequirements: {
          'row-sv-1': ['Verstaanbaar'], // 1 >= 2 → NOT mastered
          'row-sv-2': ['Weinig fouten'], // 1 >= 1 → mastered
        },
      }),
    ];
    const result = perRowMasteryRate(MASTERY_RUBRIC, students);
    expect(result['row-sv-1'].masteredCount).toBe(1); // only Femke
    expect(result['row-sv-1'].total).toBe(3);
    expect(result['row-sv-1'].percent).toBeCloseTo(1 / 3);
    expect(result['row-sv-2'].masteredCount).toBe(2); // Femke + Nina
    expect(result['row-sv-2'].percent).toBeCloseTo(2 / 3);
  });

  it('empty students → n:0, no NaN', () => {
    const result = perRowMasteryRate(MASTERY_RUBRIC, []);
    for (const rowId of ['row-sv-1', 'row-sv-2']) {
      expect(result[rowId].total).toBe(0);
      expect(Number.isNaN(result[rowId].percent)).toBe(false);
      expect(result[rowId].percent).toBe(0);
    }
  });

  it('missing metRequirements[rowId] → excluded from denominator', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({
        studentName: 'A',
        metRequirements: { 'row-sv-1': ['Verstaanbaar', 'Goede intonatie'] }, // row-sv-2 missing
      }),
    ];
    const result = perRowMasteryRate(MASTERY_RUBRIC, students);
    expect(result['row-sv-1'].total).toBe(1);
    expect(result['row-sv-2'].total).toBe(0); // missing → excluded
  });

  it('notMadeRows: excluded from mastery-rate denominator', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({
        studentName: 'A',
        metRequirements: { 'row-sv-1': ['Verstaanbaar', 'Goede intonatie'] },
      }),
      makeStudent({
        studentName: 'B',
        metRequirements: { 'row-sv-1': [] },
        notMadeRows: { 'row-sv-1': true },
      }),
    ];
    const result = perRowMasteryRate(MASTERY_RUBRIC, students);
    expect(result['row-sv-1'].total).toBe(1); // B excluded
    expect(result['row-sv-1'].masteredCount).toBe(1);
  });

  it('self-assessment excluded by default', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({ metRequirements: { 'row-sv-1': ['Verstaanbaar', 'Goede intonatie'] }, is_self_assessment: true }),
      makeStudent({ studentName: 'B', metRequirements: { 'row-sv-1': [] } }),
    ];
    const result = perRowMasteryRate(MASTERY_RUBRIC, students);
    expect(result['row-sv-1'].total).toBe(1); // self excluded
    expect(result['row-sv-1'].masteredCount).toBe(0);
  });
});

// ── perCalculationPointRate ───────────────────────────────────────────────────

describe('perCalculationPointRate', () => {
  it('computes correct rate per calc row', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({
        studentName: 'A',
        calculationCorrect: { 'row-wk-1': true, 'row-wk-3': true },
        rowScores: { 'row-wk-1': 6, 'row-wk-3': 5 },
      }),
      makeStudent({
        studentName: 'B',
        calculationCorrect: { 'row-wk-1': false, 'row-wk-3': true },
        rowScores: { 'row-wk-1': 4, 'row-wk-3': 3 },
      }),
      makeStudent({
        studentName: 'C',
        calculationCorrect: { 'row-wk-1': true, 'row-wk-3': false },
        rowScores: { 'row-wk-1': 5, 'row-wk-3': 2 },
      }),
    ];
    const result = perCalculationPointRate(EXAM_RUBRIC, students);
    // row-wk-1: A+C correct → 2/3
    expect(result['row-wk-1'].correctRate).toBeCloseTo(2 / 3);
    // row-wk-3: A+B correct → 2/3
    expect(result['row-wk-3'].correctRate).toBeCloseTo(2 / 3);
    // row-wk-2 has no calculationPoints → not in result
    expect('row-wk-2' in result).toBe(false);
  });

  it('empty students → correctRate:0, no NaN', () => {
    const result = perCalculationPointRate(EXAM_RUBRIC, []);
    expect(result['row-wk-1'].correctRate).toBe(0);
    expect(result['row-wk-3'].correctRate).toBe(0);
    expect(Number.isNaN(result['row-wk-1'].correctRate)).toBe(false);
  });

  it('notMadeRows: student excluded from that calc row\'s denominator', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({
        studentName: 'A',
        calculationCorrect: { 'row-wk-1': true },
        rowScores: { 'row-wk-1': 6 },
      }),
      makeStudent({
        studentName: 'Tijs',
        calculationCorrect: { 'row-wk-1': false },
        rowScores: { 'row-wk-1': 0 },
        notMadeRows: { 'row-wk-1': true },
      }),
    ];
    const result = perCalculationPointRate(EXAM_RUBRIC, students);
    expect(result['row-wk-1'].correctRate).toBeCloseTo(1.0); // Tijs excluded → 1/1
  });

  it('undefined calculationCorrect[rowId] → excluded from denominator', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({
        studentName: 'A',
        calculationCorrect: { 'row-wk-1': true }, // row-wk-3 missing
        rowScores: { 'row-wk-1': 6 },
      }),
    ];
    const result = perCalculationPointRate(EXAM_RUBRIC, students);
    expect(result['row-wk-1'].correctRate).toBeCloseTo(1.0);
    expect(result['row-wk-3'].correctRate).toBe(0); // no graded students
  });

  it('self-assessment excluded by default', () => {
    const students: AnalyticsStudent[] = [
      makeStudent({ calculationCorrect: { 'row-wk-1': false }, is_self_assessment: true }),
      makeStudent({ studentName: 'B', calculationCorrect: { 'row-wk-1': true } }),
    ];
    const result = perCalculationPointRate(EXAM_RUBRIC, students);
    expect(result['row-wk-1'].correctRate).toBeCloseTo(1.0);
  });
});

// ── classAverage ──────────────────────────────────────────────────────────────

describe('classAverage', () => {
  const rubric = makeRubric({ totalPossiblePoints: 10, type: 'exam', rows: [] });

  it('computes mean, median, stdev, min, max correctly', () => {
    // scores: 5, 10 → ratios: 0.5, 1.0
    // mean = 0.75, median = 0.75, stdev = sqrt(0.0625) = 0.25
    const students = [
      makeStudent({ studentName: 'A', totalScore: 5 }),
      makeStudent({ studentName: 'B', totalScore: 10 }),
    ];
    const result = classAverage(rubric, students);
    expect(result.n).toBe(2);
    expect(result.mean).toBeCloseTo(0.75);
    expect(result.median).toBeCloseTo(0.75);
    expect(result.stdev).toBeCloseTo(0.25);
    expect(result.min).toBeCloseTo(0.5);
    expect(result.max).toBeCloseTo(1.0);
  });

  it('n=1: stdev is 0, not NaN (population stdev, not sample)', () => {
    const students = [makeStudent({ totalScore: 5 })];
    const result = classAverage(rubric, students);
    expect(result.n).toBe(1);
    expect(result.stdev).toBe(0);
    expect(Number.isNaN(result.stdev)).toBe(false);
  });

  it('odd n: median is middle element', () => {
    const students = [
      makeStudent({ studentName: 'A', totalScore: 2 }),
      makeStudent({ studentName: 'B', totalScore: 6 }),
      makeStudent({ studentName: 'C', totalScore: 10 }),
    ];
    const result = classAverage(rubric, students);
    // ratios: 0.2, 0.6, 1.0 → median = 0.6
    expect(result.median).toBeCloseTo(0.6);
    expect(result.n).toBe(3);
  });

  it('empty students → zeroed shape, no NaN', () => {
    const result = classAverage(rubric, []);
    expect(result.n).toBe(0);
    expect(result.mean).toBe(0);
    expect(result.median).toBe(0);
    expect(result.stdev).toBe(0);
    expect(result.min).toBe(0);
    expect(result.max).toBe(0);
    for (const v of Object.values(result)) {
      expect(Number.isNaN(v)).toBe(false);
    }
  });

  it('totalPossiblePoints = 0 → zeroed shape, no NaN', () => {
    const r0 = makeRubric({ totalPossiblePoints: 0 });
    const students = [makeStudent({ totalScore: 5 })];
    const result = classAverage(r0, students);
    expect(result.n).toBe(0);
    expect(Number.isNaN(result.mean)).toBe(false);
  });

  it('self-assessment excluded by default, included with flag', () => {
    const students = [
      makeStudent({ studentName: 'Regular', totalScore: 10 }),
      makeStudent({ studentName: 'Self', totalScore: 0, is_self_assessment: true }),
    ];
    const defaultResult = classAverage(rubric, students);
    expect(defaultResult.n).toBe(1);
    expect(defaultResult.mean).toBeCloseTo(1.0);

    const includedResult = classAverage(rubric, students, { includeSelfAssessment: true });
    expect(includedResult.n).toBe(2);
    expect(includedResult.mean).toBeCloseTo(0.5);
  });
});

// ── hardestQuestions ──────────────────────────────────────────────────────────

describe('hardestQuestions', () => {
  it('returns n entries sorted ascending by avgPercent', () => {
    const avgResult = {
      'row-wk-1': { avgPoints: 1, avgPercent: 0.2, maxPoints: 5, n: 3 },
      'row-wk-2': { avgPoints: 4, avgPercent: 0.8, maxPoints: 5, n: 3 },
      'row-wk-3': { avgPoints: 2, avgPercent: 0.4, maxPoints: 5, n: 3 },
    };
    const result = hardestQuestions(avgResult, 2);
    expect(result).toHaveLength(2);
    expect(result[0].rowId).toBe('row-wk-1');
    expect(result[0].avgPercent).toBeCloseTo(0.2);
    expect(result[1].rowId).toBe('row-wk-3');
  });

  it('default n=3: at most 3 entries', () => {
    const avgResult = {
      'r1': { avgPoints: 1, avgPercent: 0.1, maxPoints: 10, n: 2 },
      'r2': { avgPoints: 2, avgPercent: 0.2, maxPoints: 10, n: 2 },
      'r3': { avgPoints: 3, avgPercent: 0.3, maxPoints: 10, n: 2 },
      'r4': { avgPoints: 4, avgPercent: 0.4, maxPoints: 10, n: 2 },
    };
    const result = hardestQuestions(avgResult);
    expect(result).toHaveLength(3);
    expect(result[0].rowId).toBe('r1');
  });

  it('empty input → empty array', () => {
    expect(hardestQuestions({})).toEqual([]);
    expect(hardestQuestions({}, 5)).toEqual([]);
  });

  it('n larger than available rows → returns all', () => {
    const avgResult = {
      'r1': { avgPoints: 1, avgPercent: 0.1, maxPoints: 10, n: 1 },
    };
    const result = hardestQuestions(avgResult, 10);
    expect(result).toHaveLength(1);
  });
});
