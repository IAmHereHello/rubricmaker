import React, { useState, useEffect, useMemo } from 'react';
import { Class, ClassStudent, GradedStudent, Rubric } from '@/types/rubric';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Loader2, FileText, CheckCircle2, HelpCircle, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { useToast } from '@/components/ui/use-toast';
import { useRubricStore } from '@/hooks/useRubricStore';

export default function LVSPage() {
    const navigate = useNavigate();
    const { toast } = useToast();
    const { rubrics, fetchRubrics } = useRubricStore();

    // -- State --
    const [classes, setClasses] = useState<Class[]>([]);
    const [selectedClassId, setSelectedClassId] = useState<string>('');
    const [students, setStudents] = useState<ClassStudent[]>([]);

    const [allResults, setAllResults] = useState<any[]>([]);

    const [isLoadingClasses, setIsLoadingClasses] = useState(false);
    const [isLoadingData, setIsLoadingData] = useState(false);

    const [selectedResult, setSelectedResult] = useState<any | null>(null);
    const [isDetailOpen, setIsDetailOpen] = useState(false);

    // -- Dialog State --
    const [isAddClassOpen, setIsAddClassOpen] = useState(false);
    const [newClassName, setNewClassName] = useState('');
    const [newClassRoster, setNewClassRoster] = useState('');
    const [isCreatingClass, setIsCreatingClass] = useState(false);
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [addClassStep, setAddClassStep] = useState<'form' | 'initials'>('form');
    const [addClassParsedNames, setAddClassParsedNames] = useState<string[]>([]);
    const [addClassDuplicates, setAddClassDuplicates] = useState<{ name: string; indices: number[] }[]>([]);
    const [addClassInitialsMap, setAddClassInitialsMap] = useState<Record<number, string>>({});

    // Initial Fetch
    useEffect(() => {
        fetchRubrics();
        async function loadClasses() {
            setIsLoadingClasses(true);
            try {
                const res = await fetch('/api/classes');
                const data = await res.json();
                setClasses(data);
            } catch (e) {
            } finally {
                setIsLoadingClasses(false);
            }
        }
        loadClasses();
    }, [fetchRubrics]);

    useEffect(() => {
        async function loadData() {
            if (!selectedClassId) return;
            setIsLoadingData(true);
            setStudents([]);
            setAllResults([]);

            try {
                // Fetch Students
                const sRes = await fetch(`/api/classes/${selectedClassId}/students`);
                const sData = await sRes.json();
                setStudents(sData);

                // Fetch All Results
                const rRes = await fetch('/api/results');
                const rData = await rRes.json();
                setAllResults(rData);

            } catch (e) {
            } finally {
                setIsLoadingData(false);
            }
        }
        loadData();
    }, [selectedClassId]);

    const handleDeleteClass = async () => {
        if (!selectedClassId) return;
        try {
            await fetch(`/api/classes/${selectedClassId}`, { method: 'DELETE' });
            toast({ title: "Class Deleted" });
            setSelectedClassId('');
            setClasses(prev => prev.filter(c => c.id !== selectedClassId));
            setIsDeleteConfirmOpen(false);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : 'Unknown error';
            toast({ variant: "destructive", title: "Error deleting class", description: message });
        }
    };

    function findDuplicatesLVS(names: string[]): { name: string; indices: number[] }[] {
        const byKey = new Map<string, number[]>();
        names.forEach((n, i) => {
            const key = n.toLowerCase().trim();
            if (!byKey.has(key)) byKey.set(key, []);
            byKey.get(key)!.push(i);
        });
        return Array.from(byKey.entries())
            .filter(([, idxs]) => idxs.length > 1)
            .map(([, idxs]) => ({ name: names[idxs[0]], indices: idxs }));
    }

    const handleAddClassFirstStep = () => {
        if (!newClassName.trim()) return;
        const studentNames = newClassRoster.split('\n').map(n => n.trim()).filter(n => n.length > 0);
        const dups = findDuplicatesLVS(studentNames);
        if (dups.length > 0) {
            setAddClassParsedNames(studentNames);
            setAddClassDuplicates(dups);
            setAddClassInitialsMap({});
            setAddClassStep('initials');
        } else {
            doCreateClass(studentNames);
        }
    };

    const handleAddClassInitialsSubmit = () => {
        const finalNames = addClassParsedNames.map((n, i) => {
            const ini = addClassInitialsMap[i];
            return ini ? `${n.trim()} ${ini.trim().toUpperCase().charAt(0)}.` : n.trim();
        });
        doCreateClass(finalNames);
    };

    const doCreateClass = async (studentNames: string[]) => {
        if (!newClassName.trim()) return;
        setIsCreatingClass(true);
        try {
            const classId = crypto.randomUUID();
            await fetch('/api/classes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: classId, name: newClassName.trim() })
            });

            for (const name of studentNames) {
                await fetch('/api/students', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: crypto.randomUUID(), class_id: classId, name })
                });
            }

            toast({ title: "Class Created" });
            setNewClassName('');
            setNewClassRoster('');
            setAddClassStep('form');
            setIsAddClassOpen(false);

            const res = await fetch('/api/classes');
            setClasses(await res.json());

        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : 'Unknown error';
            toast({ variant: "destructive", title: "Error creating class", description: message });
        } finally {
            setIsCreatingClass(false);
        }
    };

    const handleCreateClass = () => handleAddClassFirstStep();

    const selectedClassName = useMemo(
        () => classes.find(c => c.id === selectedClassId)?.name,
        [classes, selectedClassId]
    );

    // Derived Rubrics used by these results
    const relatedRubricsMap = useMemo(() => {
        const map = new Map<string, typeof rubrics[0]>();
        allResults.forEach(r => {
            if (students.some(s => s.name === r.student_name) && r.class_name === selectedClassName) {
                const rubric = rubrics.find(ru => ru.id === r.rubric_id);
                if (rubric) map.set(r.rubric_id, rubric);
            }
        });
        return map;
    }, [allResults, students, rubrics, selectedClassName]);

    const sortedRubricIds = useMemo(() => {
        return Array.from(relatedRubricsMap.keys()).sort((a, b) => {
            const dateA = new Date(relatedRubricsMap.get(a)?.createdAt || 0).getTime();
            const dateB = new Date(relatedRubricsMap.get(b)?.createdAt || 0).getTime();
            return dateB - dateA;
        });
    }, [relatedRubricsMap]);

    const getCellContent = (student: ClassStudent, rubricId: string) => {
        const match = allResults.find(r =>
            r.rubric_id === rubricId
            && r.student_name === student.name
            && r.class_name === selectedClassName
        );
        if (!match) return null;

        const rubric = relatedRubricsMap.get(rubricId);
        const isMastery = rubric?.gradingMethod === 'mastery';

        let label = '-';
        let colorClass = 'bg-muted text-muted-foreground';

        if (match.score !== null) {
            label = String(match.score);
            if (isMastery) {
                // In mastery mode, map values if possible or just show numeric score bounds
                if (match.score >= 2) {
                    label = 'E'; colorClass = 'bg-blue-100 text-blue-700 border-blue-200';
                } else if (match.score >= 1) {
                    label = 'B'; colorClass = 'bg-green-100 text-green-700 border-green-200';
                } else {
                    label = 'IO'; colorClass = 'bg-orange-100 text-orange-700 border-orange-200';
                }
            } else {
                if (match.score >= (rubric?.totalPossiblePoints || 10) * 0.8) {
                    colorClass = 'bg-green-100 text-green-700 border-green-200';
                } else if (match.score >= (rubric?.totalPossiblePoints || 10) * 0.55) {
                    colorClass = 'bg-yellow-100 text-yellow-700 border-yellow-200';
                } else {
                    colorClass = 'bg-red-100 text-red-700 border-red-200';
                }
            }
        }

        return (
            <button
                onClick={() => {
                    setSelectedResult(match);
                    setIsDetailOpen(true);
                }}
                className={cn("w-10 h-10 rounded-md border flex items-center justify-center text-sm font-bold transition-transform hover:scale-105", colorClass)}
            >
                {label}
            </button>
        );
    };

    return (
        <div className="min-h-screen bg-background p-8">
            <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" onClick={() => navigate('/')}>
                        <ArrowLeft className="mr-2 h-4 w-4" /> Back
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Leerling Volg Systeem (LVS)</h1>
                        <p className="text-muted-foreground">Select a class to view the tracking matrix</p>
                    </div>
                </div>
            </div>

            <div className="mb-6 flex items-center gap-4">
                <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                    <SelectTrigger className="w-[280px]">
                        <SelectValue placeholder="Select a class..." />
                    </SelectTrigger>
                    <SelectContent>
                        {classes.map(c => (
                            <SelectItem key={c.id} value={c.id}>
                                {c.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                {isLoadingData && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}

                <Button onClick={() => setIsAddClassOpen(true)} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Nieuwe Klas
                </Button>

                {selectedClassId && (
                    <Button
                        variant="destructive"
                        size="icon"
                        onClick={() => setIsDeleteConfirmOpen(true)}
                        title="Delete Class"
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                )}
            </div>

            {selectedClassId && (
                <Card className="shadow-md overflow-hidden">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/50">
                                    <TableHead className="w-[200px] sticky left-0 bg-background z-20 font-bold border-r">Student</TableHead>
                                    {sortedRubricIds.map(rId => (
                                        <TableHead key={rId} className="min-w-[100px] text-center font-semibold">
                                            <div className="flex flex-col items-center gap-1 py-2">
                                                <span className="whitespace-nowrap">{relatedRubricsMap.get(rId)?.name}</span>
                                            </div>
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {students.map(student => (
                                    <TableRow key={student.id}>
                                        <TableCell className="sticky left-0 bg-background z-10 font-medium border-r">
                                            {student.name}
                                        </TableCell>
                                        {sortedRubricIds.map(rId => (
                                            <TableCell key={rId} className="text-center p-2">
                                                <div className="flex justify-center">
                                                    {getCellContent(student, rId)}
                                                </div>
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))}
                                {students.length === 0 && !isLoadingData && (
                                    <TableRow>
                                        <TableCell colSpan={sortedRubricIds.length + 1} className="text-center p-8 text-muted-foreground">
                                            No students found in this class.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </Card>
            )}

            <Dialog open={isAddClassOpen} onOpenChange={setIsAddClassOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add New Class</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Class Name</Label>
                            <Input
                                placeholder="e.g. Havo 4 - Dutch"
                                value={newClassName}
                                onChange={e => setNewClassName(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Student Roster</Label>
                            <Textarea
                                placeholder="Paste student names here (one per line)..."
                                className="min-h-[150px]"
                                value={newClassRoster}
                                onChange={e => setNewClassRoster(e.target.value)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAddClassOpen(false)}>Cancel</Button>
                        <Button onClick={handleCreateClass} disabled={!newClassName.trim() || isCreatingClass}>
                            {isCreatingClass && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Create Class
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Simple dialog wrapper for viewing result object JSON for now */}
            <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Result Details</DialogTitle>
                    </DialogHeader>
                    <div className="py-4">
                        <div className="bg-muted p-4 rounded-lg overflow-x-auto text-sm font-mono">
                            {JSON.stringify(selectedResult, null, 2)}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
