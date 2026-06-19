import { create } from 'zustand';
import { toast } from 'sonner';
import { Rubric, Column, Row, CriteriaCell, Threshold, ScoringMode, GradedStudent, HorizontalGradingSessionState } from '@/types/rubric';

interface RubricStore {
  rubrics: Rubric[];
  currentRubric: Partial<Rubric> | null;
  horizontalSessions: HorizontalGradingSessionState[];
  isLoading: boolean;

  fetchRubrics: () => Promise<void>;
  setCurrentRubric: (rubric: Partial<Rubric> | null) => void;
  updateCurrentRubric: (updates: Partial<Rubric>) => void;
  saveRubric: (rubric?: Rubric) => Promise<void>;
  deleteRubric: (id: string) => Promise<void>;
  getRubricById: (id: string) => Rubric | undefined;
  importRubric: (rubricData: Partial<Rubric>) => void;
  duplicateRubric: (rubric: Rubric) => Promise<void>;

  addColumn: (column: Column) => void;
  updateColumn: (id: string, updates: Partial<Column>) => void;
  removeColumn: (id: string) => void;
  reorderColumns: (columns: Column[]) => void;
  setScoringMode: (mode: ScoringMode) => void;
  addRow: (row: Row) => void;
  addRows: (rows: Row[]) => void;
  updateRow: (id: string, updates: Partial<Row>) => void;
  removeRow: (id: string) => void;
  setCriteria: (cell: CriteriaCell) => void;
  setThresholds: (thresholds: Threshold[]) => void;

  addGradedStudent: (rubricId: string, student: GradedStudent) => void;
  clearGradedStudents: (rubricId: string) => void;

  saveHorizontalSession: (session: HorizontalGradingSessionState) => void;
  getHorizontalSession: (rubricId: string) => HorizontalGradingSessionState | undefined;
  deleteHorizontalSession: (rubricId: string) => void;

  getUniqueClassNames: () => string[];
  getStudentsByClassName: (className: string) => { rubric: Rubric; students: GradedStudent[] }[];
}

const generateId = () => Math.random().toString(36).substr(2, 9);

export const useRubricStore = create<RubricStore>()(
  (set, get) => ({
    rubrics: [],
    currentRubric: null,
    horizontalSessions: [],
    isLoading: false,

    fetchRubrics: async () => {
      set({ isLoading: true });
      try {
        const response = await fetch('/api/rubrics');
        if (!response.ok) throw new Error('Failed to fetch rubrics');

        const data = await response.json();

        const rubrics: Rubric[] = data.map((row: { id: string; title: string; grading_method: string; data: Rubric }) => ({
          ...row.data,
          id: row.id,
          name: row.title,
          gradingMethod: row.grading_method,
        }));

        set({ rubrics });
      } catch (error) {
        toast.error('Failed to load rubrics');
      } finally {
        set({ isLoading: false });
      }
    },

    setCurrentRubric: (rubric) => set({ currentRubric: rubric }),

    updateCurrentRubric: (updates) => set((state) => ({
      currentRubric: state.currentRubric
        ? { ...state.currentRubric, ...updates }
        : updates
    })),

    saveRubric: async (rubricToCheck?: Rubric) => {
      const { currentRubric, rubrics } = get();
      let rubricToSave: Rubric;

      if (rubricToCheck) {
        rubricToSave = rubricToCheck;
      } else {
        if (!currentRubric || !currentRubric.name) return;

        const now = new Date();
        const columns = (currentRubric.columns || []);
        const rows = (currentRubric.rows || []);
        const scoringMode = currentRubric.scoringMode || 'discrete';
        const type = currentRubric.type || 'assignment';

        let totalPossiblePoints: number;
        if (type === 'exam') {
          totalPossiblePoints = rows.reduce((sum, row) => sum + (row.maxPoints || 0) + (row.calculationPoints || 0), 0);
        } else {
          const calculationPointsTotal = rows.reduce((sum, row) => sum + (row.calculationPoints || 0), 0);
          if (scoringMode === 'cumulative') {
            totalPossiblePoints = columns.reduce((sum, col) => sum + col.points, 0) * rows.length + calculationPointsTotal;
          } else {
            totalPossiblePoints = (columns.length > 0 ? Math.max(...columns.map(c => c.points)) : 0) * rows.length + calculationPointsTotal;
          }
        }

        const existingRubric = rubrics.find(r => r.id === currentRubric.id);

        rubricToSave = {
          id: currentRubric.id || generateId(),
          name: currentRubric.name,
          type,
          columns: columns,
          rows: rows,
          criteria: currentRubric.criteria || [],
          thresholds: currentRubric.thresholds || [],
          totalPossiblePoints,
          scoringMode,
          gradedStudents: existingRubric?.gradedStudents || currentRubric.gradedStudents || [],
          createdAt: currentRubric.createdAt || now,
          updatedAt: now,
          gradingMethod: currentRubric.gradingMethod || 'points',
          learningGoalRules: currentRubric.learningGoalRules,
          masteryThresholds: currentRubric.masteryThresholds,
          gradingScales: currentRubric.gradingScales,
        };
      }

      try {
        const payload = {
          id: rubricToSave.id,
          title: rubricToSave.name,
          grading_method: rubricToSave.gradingMethod,
          data: rubricToSave
        };

        const response = await fetch('/api/rubrics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error('Failed to save rubric');

        set((state) => {
          const filtered = state.rubrics.filter(r => r.id !== rubricToSave.id);
          return {
            rubrics: [...filtered, rubricToSave],
            currentRubric: null
          };
        });
        toast.success('Rubric saved');
      } catch (error) {
        toast.error('Failed to save rubric');
      }
    },

    deleteRubric: async (id) => {
      try {
        const response = await fetch(`/api/rubrics/${id}`, { method: 'DELETE' });
        if (!response.ok) throw new Error('Failed to delete rubric');

        set((state) => ({
          rubrics: state.rubrics.filter(r => r.id !== id),
          horizontalSessions: state.horizontalSessions.filter(s => s.rubricId !== id)
        }));
        toast.success('Rubric deleted');
      } catch (error) {
        toast.error('Failed to delete rubric');
      }
    },

    getRubricById: (id) => get().rubrics.find(r => r.id === id),

    importRubric: (rubricData) => {
      const { rubrics } = get();
      const now = new Date();
      const columns = rubricData.columns || [];
      const rows = rubricData.rows || [];
      const scoringMode = rubricData.scoringMode || 'discrete';

      const calculationPointsTotal = rows.reduce((sum, row) => sum + (row.calculationPoints || 0), 0);

      let totalPossiblePoints: number;
      if (scoringMode === 'cumulative') {
        totalPossiblePoints = columns.reduce((sum, col) => sum + col.points, 0) * rows.length + calculationPointsTotal;
      } else {
        totalPossiblePoints = Math.max(...columns.map(c => c.points), 0) * rows.length + calculationPointsTotal;
      }

      const newRubric: Rubric = {
        id: generateId(),
        name: rubricData.name || 'Imported Rubric',
        description: rubricData.description || '',
        type: rubricData.type || 'assignment',
        columns: columns,
        rows: rows,
        criteria: rubricData.criteria || [],
        thresholds: rubricData.thresholds || [],
        totalPossiblePoints,
        scoringMode,
        gradedStudents: [],
        createdAt: now,
        updatedAt: now,
        gradingMethod: rubricData.gradingMethod,
        learningGoalRules: rubricData.learningGoalRules,
        masteryThresholds: rubricData.masteryThresholds,
      };

      set({ rubrics: [...rubrics, newRubric] });
    },

    duplicateRubric: async (originalRubric) => {
      const { saveRubric } = get();
      const rowMap = new Map<string, string>();
      const colMap = new Map<string, string>();

      const newColumns = originalRubric.columns.map(col => {
        const newId = generateId();
        colMap.set(col.id, newId);
        return { ...col, id: newId };
      });

      const newRows = originalRubric.rows.map(row => {
        const newId = generateId();
        rowMap.set(row.id, newId);
        return { ...row, id: newId };
      });

      const newCriteria = (originalRubric.criteria || []).map(crit => ({
        ...crit,
        rowId: rowMap.get(crit.rowId) || crit.rowId,
        columnId: colMap.get(crit.columnId) || crit.columnId,
      }));

      const newRubric: Rubric = {
        ...originalRubric,
        id: generateId(),
        name: `${originalRubric.name} (Kopie)`,
        columns: newColumns,
        rows: newRows,
        criteria: newCriteria,
        gradedStudents: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await saveRubric(newRubric);
    },

    addColumn: (column) => set((state) => ({
      currentRubric: { ...state.currentRubric, columns: [...(state.currentRubric?.columns || []), column] }
    })),
    updateColumn: (id, updates) => set((state) => ({
      currentRubric: { ...state.currentRubric, columns: (state.currentRubric?.columns || []).map(col => col.id === id ? { ...col, ...updates } : col) }
    })),
    removeColumn: (id) => set((state) => ({
      currentRubric: {
        ...state.currentRubric,
        columns: (state.currentRubric?.columns || []).filter(col => col.id !== id),
        criteria: (state.currentRubric?.criteria || []).filter(c => c.columnId !== id)
      }
    })),
    reorderColumns: (columns) => set((state) => ({ currentRubric: { ...state.currentRubric, columns } })),
    setScoringMode: (mode) => set((state) => ({ currentRubric: { ...state.currentRubric, scoringMode: mode } })),
    addRow: (row) => set((state) => ({ currentRubric: { ...state.currentRubric, rows: [...(state.currentRubric?.rows || []), row] } })),
    addRows: (rows) => set((state) => ({ currentRubric: { ...state.currentRubric, rows: [...(state.currentRubric?.rows || []), ...rows] } })),
    updateRow: (id, updates) => set((state) => ({
      currentRubric: { ...state.currentRubric, rows: (state.currentRubric?.rows || []).map(row => row.id === id ? { ...row, ...updates } : row) }
    })),
    removeRow: (id) => set((state) => ({
      currentRubric: {
        ...state.currentRubric,
        rows: (state.currentRubric?.rows || []).filter(row => row.id !== id),
        criteria: (state.currentRubric?.criteria || []).filter(c => c.rowId !== id)
      }
    })),
    setCriteria: (cell) => set((state) => {
      const existingCriteria = state.currentRubric?.criteria || [];
      const existingIndex = existingCriteria.findIndex(c => c.rowId === cell.rowId && c.columnId === cell.columnId);
      let newCriteria;
      if (existingIndex >= 0) {
        newCriteria = existingCriteria.map((c, i) => i === existingIndex ? cell : c);
      } else {
        newCriteria = [...existingCriteria, cell];
      }
      return { currentRubric: { ...state.currentRubric, criteria: newCriteria } };
    }),
    setThresholds: (thresholds) => set((state) => ({ currentRubric: { ...state.currentRubric, thresholds } })),

    addGradedStudent: (rubricId, student) => set((state) => ({
      rubrics: state.rubrics.map(r => r.id === rubricId ? { ...r, gradedStudents: [...(r.gradedStudents || []), student] } : r)
    })),
    clearGradedStudents: (rubricId) => set((state) => ({
      rubrics: state.rubrics.map(r => r.id === rubricId ? { ...r, gradedStudents: [] } : r)
    })),

    saveHorizontalSession: (session) => set((state) => {
      const existingIndex = state.horizontalSessions.findIndex(s => s.rubricId === session.rubricId);
      if (existingIndex >= 0) {
        return { horizontalSessions: state.horizontalSessions.map((s, i) => i === existingIndex ? session : s) };
      }
      return { horizontalSessions: [...state.horizontalSessions, session] };
    }),
    getHorizontalSession: (rubricId) => get().horizontalSessions.find(s => s.rubricId === rubricId),
    deleteHorizontalSession: (rubricId) => set((state) => ({
      horizontalSessions: state.horizontalSessions.filter(s => s.rubricId !== rubricId)
    })),

    getUniqueClassNames: () => {
      const { rubrics } = get();
      const classNames = new Set<string>();
      rubrics.forEach(r => {
        r.gradedStudents?.forEach(s => {
          if (s.className) classNames.add(s.className);
        });
      });
      return Array.from(classNames).sort();
    },

    getStudentsByClassName: (className) => {
      const { rubrics } = get();
      return rubrics
        .map(r => ({
          rubric: r,
          students: r.gradedStudents?.filter(s => s.className === className) || []
        }))
        .filter(item => item.students.length > 0);
    },
  }));
