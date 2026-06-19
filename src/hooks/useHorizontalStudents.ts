import { useState, useEffect, useCallback } from 'react';
import { ClassStudent } from '@/types/rubric';

interface UseHorizontalStudentsProps {
    initialStudentNames: string[];
}

export interface ClassStudentsResult {
    students: ClassStudent[];
    names: string[];
    studentMap: Record<string, string>;
}

/**
 * Manages student name lists and LVS class/session integration.
 * Cross-cutting handlers (handleSessionChange, handleClassCreated) live in the
 * orchestrator because they also reset navigation and scoring state.
 */
export function useHorizontalStudents({ initialStudentNames }: UseHorizontalStudentsProps) {
    const [activeStudentNames, setActiveStudentNames] = useState<string[]>(initialStudentNames);
    const [roster, setRoster] = useState<ClassStudent[]>([]);
    const [availableSessions, setAvailableSessions] = useState<{ id: string; name: string }[]>([]);
    const [selectedSessionId, setSelectedSessionId] = useState<string>('all');
    const [studentMap, setStudentMap] = useState<Record<string, string>>({});
    const [showCreateClassDialog, setShowCreateClassDialog] = useState(false);
    const [nameInput, setNameInput] = useState('');
    const [openCombobox, setOpenCombobox] = useState(false);

    // Fetch available classes on mount
    useEffect(() => {
        fetch('/api/classes')
            .then((r) => r.json())
            .then((data) => { if (data) setAvailableSessions(data); });
    }, []);

    // Keep activeStudentNames in sync when the prop changes (e.g. after class switch)
    useEffect(() => {
        if (initialStudentNames.length > 0) setActiveStudentNames(initialStudentNames);
    }, [initialStudentNames]);

    const handleSuggestionClick = useCallback((name: string) => {
        setNameInput(name);
    }, []);

    /**
     * Fetches students for a class from the API.
     * Used by the orchestrator's handleSessionChange to get data before resetting state.
     */
    const fetchClassStudents = useCallback(async (classId: string): Promise<ClassStudentsResult | null> => {
        const req = await fetch(`/api/classes/${classId}/students`);
        const data = await req.json();
        if (!data) return null;
        const students = data as ClassStudent[];
        const names = students.map((s) => s.name);
        const studentMap: Record<string, string> = {};
        students.forEach((s) => { studentMap[s.name] = s.id; });
        return { students, names, studentMap };
    }, []);

    /**
     * Fetches the full class list from the API.
     * Used by the orchestrator's handleClassCreated.
     */
    const fetchAvailableSessions = useCallback(async (): Promise<{ id: string; name: string }[]> => {
        const req = await fetch('/api/classes');
        const data = await req.json();
        return data || [];
    }, []);

    return {
        // State
        activeStudentNames,
        setActiveStudentNames,
        roster,
        setRoster,
        availableSessions,
        setAvailableSessions,
        selectedSessionId,
        setSelectedSessionId,
        studentMap,
        setStudentMap,
        showCreateClassDialog,
        setShowCreateClassDialog,
        nameInput,
        setNameInput,
        openCombobox,
        setOpenCombobox,

        // Handlers
        handleSuggestionClick,
        fetchClassStudents,
        fetchAvailableSessions,
    };
}
