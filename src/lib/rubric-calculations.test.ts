import { describe, it, expect } from 'vitest';
import { calculateGradingScore } from './rubric-calculations';
import type { Rubric } from '@/types/rubric';

function makeRubric(overrides: Partial<Rubric>): Rubric {
  return {
    id: 'test-rubric',
    name: 'Test Rubric',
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

describe('calculateGradingScore', () => {
  it('standard discrete: sums selected column points per row', () => {
    const rubric = makeRubric({
      columns: [
        { id: 'col-0', name: 'Onvoldoende', points: 0 },
        { id: 'col-5', name: 'Voldoende', points: 5 },
        { id: 'col-10', name: 'Goed', points: 10 },
      ],
      rows: [
        { id: 'row-1', name: 'Inhoud' },
        { id: 'row-2', name: 'Structuur' },
      ],
    });

    const { totalScore, rowScores } = calculateGradingScore(
      rubric,
      { 'row-1': 'col-5', 'row-2': 'col-10' },
      {},
      false,
      false,
    );

    expect(totalScore).toBe(15);
    expect(rowScores['row-1']).toBe(5);
    expect(rowScores['row-2']).toBe(10);
  });

  it('standard discrete: unselected rows contribute 0 (empty input edge case)', () => {
    const rubric = makeRubric({
      columns: [{ id: 'col-8', name: 'Goed', points: 8 }],
      rows: [
        { id: 'row-1', name: 'Inhoud' },
        { id: 'row-2', name: 'Structuur' },
      ],
    });

    const { totalScore, rowScores } = calculateGradingScore(
      rubric,
      {},
      {},
      false,
      false,
    );

    expect(totalScore).toBe(0);
    expect(rowScores['row-1']).toBe(0);
    expect(rowScores['row-2']).toBe(0);
  });

  it('exam mode: caps row score at maxPoints and sums correctly', () => {
    const rubric = makeRubric({
      type: 'exam',
      rows: [
        { id: 'row-q1', name: 'Opgave 1', maxPoints: 5 },
        { id: 'row-q2', name: 'Opgave 2', maxPoints: 8 },
      ],
    });

    const { totalScore, rowScores } = calculateGradingScore(
      rubric,
      {},
      { 'row-q1': 7, 'row-q2': 6 },
      true,
      false,
    );

    expect(rowScores['row-q1']).toBe(5);
    expect(rowScores['row-q2']).toBe(6);
    expect(totalScore).toBe(11);
  });
});

