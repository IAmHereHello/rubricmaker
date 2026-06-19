import { useState, useMemo, useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { useParams, useNavigate } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ArrowLeft, User, MessageSquare, Save, UserPlus } from 'lucide-react';
import { useRubricStore } from '@/hooks/useRubricStore';
import { StatusBadge } from '@/components/StatusBadge';
import { cn } from '@/lib/utils';
import { CellFeedback, GradedStudent } from '@/types/rubric';
import { useResultsStore } from '@/hooks/useResultsStore';
import { PrivacyKeyDialog } from '@/components/PrivacyKeyDialog';
import { calculateGradingScore } from '@/lib/rubric-calculations';
import { StandardGradingPanel } from '@/components/StandardGradingPanel';
import { MasteryGradingPanel } from '@/components/MasteryGradingPanel';
import { ExamGradingPanel } from '@/components/ExamGradingPanel';

export function GradingView() {
  const { rubricId } = useParams();
  const navigate = useNavigate();
  const { getRubricById, addGradedStudent } = useRubricStore();
  const { saveResult, fetchResults } = useResultsStore();

  const rubric = getRubricById(rubricId || '');

  const [studentName, setStudentName] = useState('');
  const [selections, setSelections] = useState<{ [rowId: string]: string }>({});
  const [manualScores, setManualScores] = useState<{ [rowId: string]: number | string }>({});
  const [cellFeedback, setCellFeedback] = useState<CellFeedback[]>([]);
  const [generalFeedback, setGeneralFeedback] = useState('');
  const [showSummary, setShowSummary] = useState(false);
  const [showPrivacyDialog, setShowPrivacyDialog] = useState(false);
  const [metRequirements, setMetRequirements] = useState<{ [rowId: string]: string[] }>({});

  useEffect(() => {
    if (rubricId) {
      fetchResults(rubricId);
    }
  }, [rubricId, fetchResults]);

  const isExam = rubric?.type === 'exam';
  const isMastery = rubric?.gradingMethod === 'mastery';

  const handleCellClick = useCallback((rowId: string, columnId: string) => {
    setSelections((prev) => ({
      ...prev,
      [rowId]: prev[rowId] === columnId ? '' : columnId,
    }));
  }, []);

  const getCellFeedback = useCallback((rowId: string, columnId: string) => {
    return cellFeedback.find(f => f.rowId === rowId && f.columnId === columnId)?.feedback || '';
  }, [cellFeedback]);

  const setCellFeedbackValue = useCallback((rowId: string, columnId: string, feedback: string) => {
    setCellFeedback(prev => {
      const existingIndex = prev.findIndex(f => f.rowId === rowId && f.columnId === columnId);
      if (existingIndex >= 0) {
        if (!feedback) return prev.filter((_, i) => i !== existingIndex);
        return prev.map((f, i) => i === existingIndex ? { ...f, feedback } : f);
      }
      if (feedback) return [...prev, { rowId, columnId, feedback }];
      return prev;
    });
  }, []);

  const getCriteriaValue = useCallback((rowId: string, columnId: string) => {
    return rubric?.criteria.find((c) => c.rowId === rowId && c.columnId === columnId)?.description || '';
  }, [rubric]);

  const { totalScore, rowScores } = useMemo(() => {
    if (!rubric) return { totalScore: 0, rowScores: {} };
    return calculateGradingScore(rubric, selections, manualScores, isExam, isMastery);
  }, [rubric, selections, manualScores, isExam, isMastery]);

  const hasLowestColumnSelected = useMemo(() => {
    if (!rubric || rubric.columns.length === 0) return false;
    const lowestColumnId = rubric.columns[0]?.id;
    return rubric.rows.some(row => !row.isBonus && selections[row.id] === lowestColumnId);
  }, [rubric, selections]);

  const currentStatus = useMemo(() => {
    if (!rubric) return null;
    const sortedThresholds = [...rubric.thresholds].sort((a, b) => b.min - a.min);
    for (const threshold of sortedThresholds) {
      const meetsScore = threshold.max === null
        ? totalScore >= threshold.min
        : totalScore >= threshold.min && totalScore <= threshold.max;
      if (meetsScore) {
        if (threshold.requiresNoLowest && hasLowestColumnSelected) continue;
        return threshold;
      }
    }
    return rubric.thresholds[0] || null;
  }, [rubric, totalScore, hasLowestColumnSelected]);

  const generatePDF = async (): Promise<void> => {
    if (!rubric) return;

    try {
      const { jsPDF } = await import('jspdf');
      const autoTable = (await import('jspdf-autotable')).default;

      const doc = new jsPDF();

      doc.setFontSize(20);
      doc.setTextColor(13, 148, 136);
      doc.text(rubric.name, 14, 20);

      doc.setFontSize(12);
      doc.setTextColor(60, 60, 60);
      doc.text(`Student: ${studentName || 'Not specified'}`, 14, 32);
      doc.text(`Date: ${new Date().toLocaleDateString()}`, 14, 40);

      doc.setFontSize(14);
      doc.text(`Total Score: ${totalScore} / ${rubric.totalPossiblePoints} points`, 14, 52);
      doc.text(`Status: ${currentStatus?.label || 'N/A'}`, 14, 60);

      if (isExam) {
        const groups = rubric.rows.reduce((acc, row) => {
          const goal = row.learningGoal || 'Uncategorized';
          if (!acc[goal]) acc[goal] = [];
          acc[goal].push(row);
          return acc;
        }, {} as Record<string, typeof rubric.rows>);

        let finalY = 70;
        Object.entries(groups).forEach(([goal, rows]) => {
          doc.setFontSize(14);
          doc.setTextColor(13, 148, 136);
          doc.text(goal, 14, finalY);
          finalY += 10;

          autoTable(doc, {
            startY: finalY,
            head: [['Question', 'Description', 'Score', 'Feedback']],
            body: rows.map(row => [
              row.name,
              row.description || '-',
              `${rowScores[row.id] || 0} / ${row.maxPoints || 0}`,
              getCellFeedback(row.id, 'manual') || '-',
            ]),
            theme: 'grid',
            headStyles: { fillColor: [240, 240, 240], textColor: 60, fontStyle: 'bold' },
          });

          finalY = (doc as any).lastAutoTable.finalY + 15;
        });
      } else {
        autoTable(doc, {
          startY: 70,
          head: [['Learning Goal', 'Level', 'Criteria', 'Points', 'Feedback']],
          body: rubric.rows.map((row) => {
            const selectedColumnId = selections[row.id];
            const selectedColumn = rubric.columns.find((c) => c.id === selectedColumnId);
            return [
              row.name,
              selectedColumn?.name || '-',
              selectedColumnId ? getCriteriaValue(row.id, selectedColumnId) : '-',
              `${rowScores[row.id] || 0} pts`,
              selectedColumnId ? getCellFeedback(row.id, selectedColumnId) : '-',
            ];
          }),
          theme: 'striped',
          headStyles: { fillColor: [13, 148, 136], textColor: 255, fontStyle: 'bold' },
          styles: { fontSize: 8, cellPadding: 3 },
          columnStyles: {
            0: { cellWidth: 35 },
            1: { cellWidth: 25 },
            2: { cellWidth: 55 },
            3: { cellWidth: 20 },
            4: { cellWidth: 45 },
          },
        });
      }

      if (generalFeedback) {
        const startY = (doc as any).lastAutoTable?.finalY || 70;
        doc.setFontSize(12);
        doc.setTextColor(60, 60, 60);
        doc.text('General Feedback:', 14, startY + 15);
        doc.setFontSize(10);
        doc.text(doc.splitTextToSize(generalFeedback, 180), 14, startY + 25);
      }

      const pageCount = doc.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(128, 128, 128);
        doc.text(
          `Generated by Rubric Grader - Page ${i} of ${pageCount}`,
          doc.internal.pageSize.getWidth() / 2,
          doc.internal.pageSize.getHeight() - 10,
          { align: 'center' }
        );
      }

      doc.save(`${rubric.name}_${studentName || 'rubric'}.pdf`);
    } catch {
      toast.error('Failed to generate PDF. Please try again.');
    }
  };

  const saveGradedStudent = (): GradedStudent => {
    const student: GradedStudent = {
      id: Math.random().toString(36).substr(2, 9),
      studentName: studentName || 'Unknown',
      selections: { ...selections },
      rowScores: isExam || isMastery
        ? Object.fromEntries(Object.entries(manualScores).map(([k, v]) => [k, typeof v === 'string' ? parseFloat(v) || 0 : v]))
        : undefined,
      metRequirements: isMastery ? { ...metRequirements } : undefined,
      cellFeedback: [...cellFeedback],
      generalFeedback,
      totalScore,
      status: currentStatus?.status || 'development',
      statusLabel: currentStatus?.label || 'In Ontwikkeling',
      gradedAt: new Date(),
    };

    if (rubricId) {
      addGradedStudent(rubricId, student);
      saveResult(rubricId, student).catch(() => {});
    }

    return student;
  };

  const clearForm = () => {
    setStudentName('');
    setSelections({});
    setManualScores({});
    setMetRequirements({});
    setCellFeedback([]);
    setGeneralFeedback('');
  };

  const handleSaveAndExit = async (): Promise<void> => {
    saveGradedStudent();
    await generatePDF();
    setShowSummary(true);
  };

  const handleSaveAndNext = async (): Promise<void> => {
    saveGradedStudent();
    await generatePDF();
    clearForm();
  };

  if (!rubric) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground mb-4">Rubric not found</p>
            <Button onClick={() => navigate('/')}>Go Back</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const allRowsSelected = isExam
    ? rubric.rows.every(row => manualScores[row.id] !== undefined)
    : isMastery
      ? rubric.rows.every(row => manualScores[row.id] !== undefined)
      : rubric.rows.every((row) => selections[row.id]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={() => navigate('/')} className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <div className="flex flex-col">
              <h1 className="text-lg font-semibold truncate max-w-[200px] md:max-w-none">
                {rubric.name}
              </h1>
              <span className="text-green-600">Local Save Active</span>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleSaveAndNext}
                variant="outline"
                className="gap-2"
                disabled={!allRowsSelected}
              >
                <UserPlus className="h-4 w-4" />
                <span className="hidden sm:inline">Save & Next</span>
              </Button>
              <Button onClick={handleSaveAndExit} className="gap-2" disabled={!allRowsSelected}>
                <Save className="h-4 w-4" />
                <span className="hidden sm:inline">Save & Exit</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-4">
          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-4">
            <Card className="shadow-soft">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Student Info
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Label htmlFor="student-name" className="sr-only">Student Name</Label>
                <Input
                  id="student-name"
                  placeholder="Enter student name..."
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Tip: Use initials. Data is encrypted with your password.
                </p>
              </CardContent>
            </Card>

            <Card className="shadow-soft">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Score</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center">
                  <p className="text-4xl font-bold text-primary">{totalScore}</p>
                  <p className="text-sm text-muted-foreground">
                    of {rubric.totalPossiblePoints} points
                  </p>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-500',
                      currentStatus?.status === 'expert' && 'bg-status-expert',
                      currentStatus?.status === 'mastered' && 'bg-status-mastered',
                      currentStatus?.status === 'development' && 'bg-status-development'
                    )}
                    style={{
                      width: `${rubric.totalPossiblePoints > 0
                        ? (totalScore / rubric.totalPossiblePoints) * 100
                        : 0}%`,
                    }}
                  />
                </div>
                {currentStatus && (
                  <div className="flex justify-center">
                    <StatusBadge status={currentStatus.status} size="lg" />
                  </div>
                )}
                {hasLowestColumnSelected && currentStatus?.requiresNoLowest === false && (
                  <p className="text-xs text-amber-600 text-center">
                    Note: Some higher statuses require no lowest-column scores
                  </p>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-soft">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Progress</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground text-center">
                  {Object.keys(selections).filter((k) => selections[k]).length} of {rubric.rows.length} goals graded
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Main Panel */}
          <div className="lg:col-span-3 space-y-4">
            {isMastery ? (
              <MasteryGradingPanel
                rubric={rubric}
                manualScores={manualScores}
                rowScores={rowScores}
                totalScore={totalScore}
                metRequirements={metRequirements}
                onScoreChange={(rowId, score) => setManualScores(prev => ({ ...prev, [rowId]: score }))}
                onMetRequirementsChange={(rowId, reqs) => setMetRequirements(prev => ({ ...prev, [rowId]: reqs }))}
              />
            ) : isExam ? (
              <ExamGradingPanel
                rubric={rubric}
                manualScores={manualScores}
                rowScores={rowScores}
                totalScore={totalScore}
                getCellFeedback={getCellFeedback}
                setCellFeedbackValue={setCellFeedbackValue}
                onScoreChange={(rowId, value) => setManualScores(prev => ({ ...prev, [rowId]: value }))}
                onScoreClear={(rowId) => setManualScores(prev => {
                  const next = { ...prev };
                  delete next[rowId];
                  return next;
                })}
              />
            ) : (
              <StandardGradingPanel
                rubric={rubric}
                selections={selections}
                rowScores={rowScores}
                totalScore={totalScore}
                onCellClick={handleCellClick}
                getCriteriaValue={getCriteriaValue}
                getCellFeedback={getCellFeedback}
                setCellFeedbackValue={setCellFeedbackValue}
              />
            )}

            <Card className="shadow-soft">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  General Feedback
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Add overall feedback and comments for the student..."
                  value={generalFeedback}
                  onChange={(e) => setGeneralFeedback(e.target.value)}
                  className="min-h-[120px]"
                />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <Dialog open={showSummary} onOpenChange={setShowSummary}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl">Grading Complete!</DialogTitle>
            <DialogDescription className="text-center">
              The PDF has been downloaded and the grade has been saved.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center py-6 space-y-4">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Student</p>
              <p className="text-xl font-semibold">{studentName || 'Not specified'}</p>
            </div>
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Total Score</p>
              <p className="text-4xl font-bold text-primary">
                {totalScore} <span className="text-lg text-muted-foreground">/ {rubric.totalPossiblePoints}</span>
              </p>
            </div>
            {currentStatus && (
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-2">Final Status</p>
                <StatusBadge status={currentStatus.status} size="lg" />
              </div>
            )}
          </div>
          <DialogFooter className="sm:justify-center">
            <Button onClick={() => navigate('/')} className="w-full sm:w-auto">
              Back to Dashboard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PrivacyKeyDialog
        isOpen={showPrivacyDialog}
        onOpenChange={setShowPrivacyDialog}
      />
    </div>
  );
}
