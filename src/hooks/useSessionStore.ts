import { create } from 'zustand';
import { toast } from 'sonner';
import { GradingSessionState } from '@/lib/excel-state';

interface SessionStore {
    isLoading: boolean;
    currentSession: GradingSessionState | null;

    saveSession: (rubricId: string, sessionState: GradingSessionState) => Promise<void>;
    fetchSession: (rubricId: string) => Promise<GradingSessionState | null>;
    checkActiveSession: () => Promise<{ rubricId: string; updatedAt: string } | null>;
    clearSession: (rubricId: string) => Promise<void>;
}

export const useSessionStore = create<SessionStore>((set, get) => ({
    isLoading: false,
    currentSession: null,

    saveSession: async (rubricId: string, sessionState: GradingSessionState) => {
        if (!sessionState.studentOrder || sessionState.studentOrder.length === 0) {
            if (!sessionState.studentsData || Object.keys(sessionState.studentsData).length === 0) {
                return;
            }
        }
        try {
            const key = `grading_session_${rubricId}`;
            const payload = JSON.stringify({
                data: sessionState,
                updated_at: new Date().toISOString()
            });
            localStorage.setItem(key, payload);
        } catch (error) {
            toast.error('Failed to save session');
        }
    },

    fetchSession: async (rubricId: string) => {
        set({ isLoading: true });
        try {
            const key = `grading_session_${rubricId}`;
            const localData = localStorage.getItem(key);
            if (localData) {
                const parsed = JSON.parse(localData);
                const sessionState = parsed.data || parsed;
                set({ currentSession: sessionState });
                return sessionState;
            }
            return null;
        } catch (error) {
            toast.error('Failed to load session');
            return null;
        } finally {
            set({ isLoading: false });
        }
    },

    checkActiveSession: async () => {
        try {
            let mostRecent: { rubricId: string; updatedAt: string } | null = null;
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key?.startsWith('grading_session_')) {
                    try {
                        const val = localStorage.getItem(key);
                        if (val) {
                            const parsed = JSON.parse(val);
                            const rubricId = key.replace('grading_session_', '');
                            const updatedAt = parsed.updated_at || new Date().toISOString();

                            if (!mostRecent || new Date(updatedAt) > new Date(mostRecent.updatedAt)) {
                                mostRecent = { rubricId, updatedAt };
                            }
                        }
                    } catch (e) {
                    }
                }
            }
            return mostRecent;
        } catch (error) {
            return null;
        }
    },

    clearSession: async (rubricId: string) => {
        try {
            localStorage.removeItem(`grading_session_${rubricId}`);
            set({ currentSession: null });
        } catch (error) {
        }
    }
}));
