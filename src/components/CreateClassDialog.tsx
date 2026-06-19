import React, { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

interface CreateClassDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    rubricId: string;
    onClassCreated: (sessionId: string) => void;
}

function findDuplicates(names: string[]): { name: string; indices: number[] }[] {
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

export function CreateClassDialog({ open, onOpenChange, rubricId, onClassCreated }: CreateClassDialogProps) {
    const [name, setName] = useState('');
    const [studentList, setStudentList] = useState('');
    const [loading, setLoading] = useState(false);
    const { toast } = useToast();
    const [step, setStep] = useState<'form' | 'initials'>('form');
    const [parsedNames, setParsedNames] = useState<string[]>([]);
    const [duplicates, setDuplicates] = useState<{ name: string; indices: number[] }[]>([]);
    const [initialsMap, setInitialsMap] = useState<Record<number, string>>({});

    const allInitialsFilled = duplicates.every(d => d.indices.every(i => (initialsMap[i] || '').trim().length > 0));

    const handleFirstStep = () => {
        if (!name.trim()) {
            toast({ title: "Name required", description: "Please enter a class name.", variant: "destructive" });
            return;
        }
        const students = studentList
            .split(/[\n,]/)
            .map(s => s.trim())
            .filter(s => s.length > 0);
        if (students.length === 0) {
            toast({ title: "Students required", description: "Please add at least one student.", variant: "destructive" });
            return;
        }
        const dups = findDuplicates(students);
        if (dups.length > 0) {
            setParsedNames(students);
            setDuplicates(dups);
            setInitialsMap({});
            setStep('initials');
        } else {
            doCreate(students);
        }
    };

    const handleInitialsSubmit = () => {
        const finalNames = parsedNames.map((n, i) => {
            const ini = initialsMap[i];
            return ini ? `${n.trim()} ${ini.trim().toUpperCase().charAt(0)}.` : n.trim();
        });
        doCreate(finalNames);
    };

    const doCreate = async (students: string[]) => {
        setLoading(true);
        try {
            const sessionId = crypto.randomUUID();
            await fetch('/api/classes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: sessionId, name: name })
            });

            for (const studentName of students) {
                await fetch('/api/students', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: crypto.randomUUID(), class_id: sessionId, name: studentName })
                });
            }

            toast({ title: "Class Created", description: `Created "${name}" with ${students.length} students.` });

            onClassCreated(sessionId);
            onOpenChange(false);
            setName('');
            setStudentList('');
            setStep('form');
        } catch (error) {
            toast({ title: "Error", description: "Failed to create class session.", variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    const handleOpenChange = (val: boolean) => {
        if (!val) setStep('form');
        onOpenChange(val);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Nieuwe Klas Toevoegen</DialogTitle>
                    <DialogDescription>
                        Maak een nieuwe klas aan om snel te kunnen starten.
                    </DialogDescription>
                </DialogHeader>
                {step === 'form' ? (
                    <>
                        <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Klas Naam</Label>
                                <Input
                                    id="name"
                                    placeholder="Bijv. Havo 4"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="students">Leerlingen (één per regel)</Label>
                                <Textarea
                                    id="students"
                                    placeholder="Jan&#10;Piet&#10;Klaas"
                                    className="h-32"
                                    value={studentList}
                                    onChange={(e) => setStudentList(e.target.value)}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={loading}>
                                Annuleren
                            </Button>
                            <Button onClick={handleFirstStep} disabled={loading}>
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Aanmaken & Starten
                            </Button>
                        </DialogFooter>
                    </>
                ) : (
                    <>
                        <div className="grid gap-4 py-4">
                            <p className="text-sm text-muted-foreground">Meerdere leerlingen met dezelfde naam gevonden. Vul een initiaal in per leerling.</p>
                            {duplicates.map(dup => (
                                <div key={dup.name} className="grid gap-2">
                                    <Label>"{dup.name}" komt {dup.indices.length} keer voor. Initialen:</Label>
                                    {dup.indices.map((idx, occIdx) => (
                                        <div key={idx} className="flex items-center gap-2">
                                            <span className="text-sm w-24 truncate">{parsedNames[idx]}</span>
                                            <Input
                                                className="w-16"
                                                maxLength={2}
                                                placeholder="A"
                                                value={initialsMap[idx] || ''}
                                                onChange={e => setInitialsMap(prev => ({ ...prev, [idx]: e.target.value }))}
                                            />
                                            <span className="text-sm text-muted-foreground">.</span>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setStep('form')} disabled={loading}>
                                Terug
                            </Button>
                            <Button onClick={handleInitialsSubmit} disabled={loading || !allInitialsFilled}>
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Aanmaken & Starten
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
