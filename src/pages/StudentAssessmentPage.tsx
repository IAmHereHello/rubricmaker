import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Rubric } from '@/types/rubric';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, CheckCircle2, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';

type StudentStep = 'intro' | 'assessment' | 'success';

interface StudentAssessmentPageProps {
  rubricId?: string;
  sessionStudentName?: string;
  sessionClassName?: string;
  onSessionComplete?: () => Promise<void>;
}

export default function StudentAssessmentPage({
  rubricId: propRubricId,
  sessionStudentName,
  sessionClassName,
  onSessionComplete
}: StudentAssessmentPageProps = {}) {
  const { rubricId: paramRubricId } = useParams();
  const rubricId = propRubricId || paramRubricId;

  const [searchParams] = useSearchParams();
  const urlClass = searchParams.get('class');

  const [step, setStep] = useState<StudentStep>('intro');
  const [loading, setLoading] = useState(true);

  const [studentName, setStudentName] = useState(sessionStudentName || '');
  const [className, setClassName] = useState(sessionClassName || urlClass || '');
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [checklistProgress, setChecklistProgress] = useState<Record<string, Record<string, boolean>>>({});

  const [rubric, setRubric] = useState<Rubric | null>(null);

  const { toast } = useToast();

  // Auto-start when in session mode (props provided)
  useEffect(() => {
    if (sessionStudentName && sessionClassName && step === 'intro') {
      setStep('assessment');
    }
  }, [sessionStudentName, sessionClassName]);

  useEffect(() => {
    if (urlClass) setClassName(urlClass);
  }, [urlClass]);

  // Load rubric from local API
  useEffect(() => {
    async function loadRubric() {
      if (!rubricId) { setLoading(false); return; }
      try {
        setLoading(true);
        const res = await fetch(`/api/rubrics/${rubricId}`);
        if (!res.ok) throw new Error('Not found');
        const row = await res.json();
        // Local API shape: { id, title, grading_method, data: <full rubric object> }
        const loaded: Rubric = { ...row.data, id: row.id, name: row.title, gradingMethod: row.grading_method };
        setRubric(loaded);
      } catch {
        toast({
          title: 'Error',
          description: 'Could not load the assessment. Please check the link.',
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    }
    loadRubric();
  }, [rubricId, toast]);

  const handleStart = () => {
    if (!studentName.trim() || !className.trim()) {
      toast({
        title: 'Required Fields',
        description: 'Please enter your name and class.',
        variant: 'destructive',
      });
      return;
    }
    setStep('assessment');
  };

  const handleSubmit = async () => {
    if (!studentName.trim()) {
      toast({ title: 'Naam vereist', description: 'Vul je naam in om in te leveren.', variant: 'destructive' });
      return;
    }
    if (!rubric?.id) {
      toast({ title: 'Technische Fout', description: 'Rubric niet geladen. Herlaad de pagina.', variant: 'destructive' });
      return;
    }
    const hasAnswers = Object.keys(answers).length > 0;
    if (!hasAnswers) {
      const confirmed = window.confirm('Je hebt nog niets ingevuld. Weet je zeker dat je wilt inleveren?');
      if (!confirmed) return;
    }

    try {
      setLoading(true);
      const res = await fetch('/api/results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: crypto.randomUUID(),
          rubric_id: rubric.id,
          student_name: studentName.trim(),
          class_name: className.trim() || null,
          score: 0,
          status: 'self-assessment',
          data: { answers, is_self_assessment: true },
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      setStep('success');
      if (onSessionComplete) await onSessionComplete();
    } catch {
      toast({
        title: 'Inleveren Mislukt',
        description: 'Kon je beoordeling niet opslaan. Probeer het opnieuw.',
        variant: 'destructive',
      });
      setLoading(false);
    }
  };

  const renderAssessmentContent = () => {
    if (!rubric) return null;
    const isMastery = rubric.gradingMethod === 'mastery';

    return (
      <div className="space-y-8">
        {rubric.rows.map((row) => (
          <Card key={row.id}>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-medium">{row.name}</CardTitle>
              {row.description && <CardDescription>{row.description}</CardDescription>}
            </CardHeader>
            <CardContent>
              {isMastery ? (
                <div className="space-y-4">
                  <div className="flex space-x-3 mb-4">
                    <Button
                      variant="outline"
                      className={cn(
                        'flex-1 border-2',
                        answers[row.id] === 1
                          ? 'bg-green-100 border-green-500 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:border-green-500 dark:text-green-400'
                          : 'border-muted hover:border-green-300'
                      )}
                      onClick={() => setAnswers((prev) => ({ ...prev, [row.id]: 1 }))}
                    >
                      <Check className="mr-2 h-4 w-4" />
                      Goed
                    </Button>
                    <Button
                      variant="outline"
                      className={cn(
                        'flex-1 border-2',
                        answers[row.id] === 0
                          ? 'bg-red-100 border-red-500 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:border-red-500 dark:text-red-400'
                          : 'border-muted hover:border-red-300'
                      )}
                      onClick={() => setAnswers((prev) => ({ ...prev, [row.id]: 0 }))}
                    >
                      <X className="mr-2 h-4 w-4" />
                      Fout
                    </Button>
                  </div>

                  {row.requirements && row.requirements.length > 0 && (
                    <div className="space-y-3 pt-2 border-t">
                      <div className="text-sm font-medium text-muted-foreground mb-2">Criteria:</div>
                      {row.requirements.map((req, idx) => (
                        <div key={idx} className="flex items-start space-x-3 p-2 rounded hover:bg-muted/50 transition-colors">
                          <Checkbox
                            id={`row-${row.id}-req-${idx}`}
                            checked={checklistProgress[row.id]?.[idx] === true}
                            onCheckedChange={(checked) => {
                              const newProgress = {
                                ...checklistProgress,
                                [row.id]: { ...(checklistProgress[row.id] || {}), [idx]: checked === true },
                              };
                              setChecklistProgress(newProgress);
                              setAnswers((prev) => ({ ...prev, [row.id]: newProgress[row.id] }));
                            }}
                          />
                          <label
                            htmlFor={`row-${row.id}-req-${idx}`}
                            className="text-sm leading-snug cursor-pointer font-normal mt-0.5"
                          >
                            {req}
                          </label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {rubric.columns && rubric.columns.length > 0 ? (
                    rubric.columns.map((col) => (
                      <div
                        key={col.id}
                        className={cn(
                          'flex items-start space-x-3 p-3 rounded-lg border transition-colors cursor-pointer hover:bg-muted/50',
                          answers[row.id] === col.id ? 'bg-primary/5 border-primary' : 'border-border'
                        )}
                        onClick={() => setAnswers((prev) => ({ ...prev, [row.id]: col.id }))}
                      >
                        <div
                          className={cn(
                            'w-4 h-4 mt-1 rounded-full border border-primary shrink-0 flex items-center justify-center',
                            answers[row.id] === col.id ? 'bg-primary' : 'bg-transparent'
                          )}
                        >
                          {answers[row.id] === col.id && <div className="w-2 h-2 rounded-full bg-primary-foreground" />}
                        </div>
                        <div className="flex-1">
                          <div className="font-semibold text-sm">{col.name}</div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-sm text-muted-foreground italic">
                      Geen niveaus gevonden voor dit criterium.
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  if (loading && !rubric && step !== 'success') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!rubric && !loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="text-destructive">Fout bij laden</CardTitle>
            <CardDescription>We konden de beoordeling niet vinden. Controleer de link.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {step === 'intro' && (
          <Card className="max-w-md mx-auto">
            <CardHeader>
              <CardTitle>Welkom</CardTitle>
              <CardDescription>{rubric?.name}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Jouw Naam</Label>
                <Input
                  id="name"
                  placeholder="Typ je naam..."
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="class">Jouw Klas</Label>
                <Input
                  id="class"
                  placeholder="Typ je klas..."
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  disabled={!!urlClass}
                />
              </div>
              <Button className="w-full" onClick={handleStart}>
                Start Beoordeling
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 'assessment' && rubric && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold">{rubric.name}</h1>
              <p className="text-muted-foreground">
                {studentName} — {className}
              </p>
            </div>
            <ScrollArea className="h-full">
              {renderAssessmentContent()}
            </ScrollArea>
            <div className="pt-4 flex justify-end">
              <Button onClick={handleSubmit} disabled={loading} size="lg">
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Inleveren
              </Button>
            </div>
          </div>
        )}

        {step === 'success' && (
          <Card className="max-w-md mx-auto text-center">
            <CardHeader>
              <div className="flex justify-center mb-4">
                <CheckCircle2 className="h-16 w-16 text-green-500" />
              </div>
              <CardTitle>Ingeleverd!</CardTitle>
              <CardDescription>Bedankt, {studentName}. Je beoordeling is opgeslagen.</CardDescription>
            </CardHeader>
          </Card>
        )}
      </div>
    </div>
  );
}
