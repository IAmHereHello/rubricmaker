import { create } from 'zustand';
import { toast } from 'sonner';
import { GradedStudent } from '@/types/rubric';

interface ResultsStore {
    results: Record<string, GradedStudent[]>; // rubricId -> students
    isLoading: boolean;
    // Actions
    fetchResults: (rubricId: string) => Promise<void>;
    saveResult: (rubricId: string, student: GradedStudent) => Promise<void>;
    getResultsByRubric: (rubricId: string) => GradedStudent[];
}

export const useResultsStore = create<ResultsStore>((set, get) => ({
    results: {},
    isLoading: false,

    fetchResults: async (rubricId: string) => {
        set({ isLoading: true });
        try {
            const res = await fetch(`/api/results/rubric/${rubricId}`);
            if (!res.ok) throw new Error('Failed to fetch results');

            const data = await res.json();

            const parsedStudents: GradedStudent[] = data.map((row: { id: string; student_name: string; class_name: string; data: GradedStudent | string }) => {
                let parsedData = row.data;
                if (typeof parsedData === 'string') {
                    try { parsedData = JSON.parse(parsedData); } catch (e) { }
                }

                return {
                    ...parsedData,
                    id: row.id,
                    studentName: row.student_name,
                    className: row.class_name
                };
            });

            set((state) => ({
                results: {
                    ...state.results,
                    [rubricId]: parsedStudents
                }
            }));
        } catch (error) {
            toast.error('Failed to load results');
        } finally {
            set({ isLoading: false });
        }
    },

    saveResult: async (rubricId: string, student: GradedStudent) => {
        const { results } = get();
        const currentList = results[rubricId] || [];

        const existingMatch = currentList.find(
            (s) => s.studentName.toLowerCase().trim() === student.studentName.toLowerCase().trim()
                && (s.className || '') === (student.className || '')
        );

        const idToUse = existingMatch ? existingMatch.id : student.id;

        const payload = {
            id: idToUse,
            rubric_id: rubricId,
            student_name: student.studentName,
            class_name: student.className,
            score: student.totalScore,
            status: student.status,
            data: student // Store the full object JSON here
        };

        try {
            const res = await fetch('/api/results', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error('Failed to save result');

            const newSavedStudent = {
                ...student,
                id: idToUse,
            };

            let newList = [...currentList];
            if (existingMatch) {
                newList = newList.map(s => s.id === existingMatch.id ? newSavedStudent : s);
            } else {
                newList.push(newSavedStudent);
            }

            set((state) => ({
                results: {
                    ...state.results,
                    [rubricId]: newList
                }
            }));

        } catch (e) {
            toast.error('Failed to save result');
            throw e;
        }
    },

    getResultsByRubric: (rubricId: string) => {
        return get().results[rubricId] || [];
    }
}));
