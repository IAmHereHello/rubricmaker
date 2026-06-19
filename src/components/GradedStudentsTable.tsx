import { format } from 'date-fns';
import { generatePdf } from '@/lib/pdf-generator';
import { ChevronDown, Download, FileText, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useRubricStore } from '@/hooks/useRubricStore';
import { StatusBadge } from '@/components/StatusBadge';
import { GradedStudent, Rubric } from '@/types/rubric';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  AnalyticsStudent,
  perQuestionAverage,
  perQuestionCorrectRate,
  perRowColumnDistribution,
  perRowMasteryRate,
  perCalculationPointRate,
} from '@/lib/rubric-analytics';

interface GradedStudentsTableProps {
  rubric: Rubric;
  students?: GradedStudent[];
  hideClear?: boolean;
}

export function GradedStudentsTable({ rubric, students: propStudents, hideClear = false }: GradedStudentsTableProps) {
  const { clearGradedStudents } = useRubricStore();
  const { t } = useLanguage();

  const students = propStudents || rubric.gradedStudents || [];

  const exportToPDF = async (studentId?: string): Promise<void> => {
    const targetStudents = studentId
      ? students.filter(s => s.id === studentId)
      : students;

    if (targetStudents.length === 0) return;

    try {
      await generatePdf(rubric, targetStudents);
    } catch {
      toast.error('Failed to generate PDF. Please try again.');
    }
  };

  const exportToExcel = async (): Promise<void> => {
    if (students.length === 0) return;

    try {
      const XLSX = await import('xlsx');

      // Build data for Excel
      const data = students.map((student) => {
        const rowData: Record<string, string | number> = {
          'Student Name': student.studentName,
          'Total Score': student.totalScore,
          'Final Status': student.statusLabel,
          'General Feedback': student.generalFeedback || '-',
          'Graded At': format(new Date(student.gradedAt), 'MMM d, yyyy HH:mm'),
        };

        // Add individual row scores and feedback
        rubric.rows.forEach((row) => {
          const selectedColumnId = student.selections[row.id];
          const selectedColumn = rubric.columns.find(c => c.id === selectedColumnId);

          // Calculate score based on scoring mode
          let score = 0;
          if (rubric.type === 'exam') {
            score = student.rowScores?.[row.id] || 0;
          } else if (selectedColumnId) {
            const colIndex = rubric.columns.findIndex(c => c.id === selectedColumnId);
            if (rubric.scoringMode === 'cumulative') {
              for (let i = 0; i <= colIndex; i++) {
                score += rubric.columns[i].points;
              }
            } else {
              score = selectedColumn?.points || 0;
            }
          }

          // Add calc points
          if (row.calculationPoints && row.calculationPoints > 0) {
            const isCorrect = student.calculationCorrect?.[row.id] !== false;
            if (isCorrect) score += row.calculationPoints;
            rowData[`${row.name} - Calc`] = isCorrect ? 'Correct' : 'Incorrect';
          }

          rowData[`${row.name} - Level`] = rubric.type === 'exam' ? 'N/A' : (selectedColumn?.name || '-');
          rowData[`${row.name} - Score`] = score;

          const cellFeedback = student.cellFeedback.find(
            f => f.rowId === row.id && (rubric.type === 'exam' ? (f.columnId === 'manual' || !f.columnId) : f.columnId === selectedColumnId)
          );
          rowData[`${row.name} - Feedback`] = cellFeedback?.feedback || '-';
        });

        return rowData;
      });

      // Create workbook and worksheet
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Graded Students');

      // Auto-size columns
      const colWidths = Object.keys(data[0] || {}).map(key => ({
        wch: Math.max(key.length, 15)
      }));
      ws['!cols'] = colWidths;

      // Question Stats sheet
      const analyticsStudents = students as AnalyticsStudent[];
      const nonBonusRows = rubric.rows.filter(r => !r.isBonus);
      const isExam = rubric.type === 'exam';
      const isMastery = rubric.gradingMethod === 'mastery';

      let statsData: Record<string, string | number>[] = [];

      if (isExam && nonBonusRows.length > 0) {
        const avgMap = perQuestionAverage(rubric, analyticsStudents);
        const correctMap = perQuestionCorrectRate(rubric, analyticsStudents);
        const calcMap = perCalculationPointRate(rubric, analyticsStudents);
        const hasCalc = nonBonusRows.some(r => (r.calculationPoints ?? 0) > 0);

        statsData = nonBonusRows.map(row => {
          const avg = avgMap[row.id];
          const corr = correctMap[row.id];
          const entry: Record<string, string | number> = {
            [t('analytics.question')]: row.name,
            [t('analytics.max_points')]: row.maxPoints ?? 0,
            [t('analytics.avg_points')]: avg ? avg.avgPoints : 0,
            [t('analytics.avg_percent')]: avg ? +(avg.avgPercent * 100).toFixed(1) : 0,
            [t('analytics.correct_percent')]: corr ? +(corr.percent * 100).toFixed(1) : 0,
            [t('analytics.n')]: avg?.n ?? 0,
          };
          if (hasCalc) {
            const cr = calcMap[row.id];
            entry[t('analytics.calc_correct')] = cr ? +(cr.correctRate * 100).toFixed(1) : '';
          }
          return entry;
        });
      } else if (isMastery && nonBonusRows.length > 0) {
        const masteryMap = perRowMasteryRate(rubric, analyticsStudents);
        statsData = nonBonusRows.map(row => {
          const mr = masteryMap[row.id];
          return {
            [t('analytics.question')]: row.name,
            [t('analytics.mastered_percent')]: mr ? +(mr.percent * 100).toFixed(1) : 0,
            [t('analytics.n')]: mr?.total ?? 0,
          };
        });
      } else if (!isExam && !isMastery && rubric.columns.length > 0 && nonBonusRows.length > 0) {
        const distMap = perRowColumnDistribution(rubric, analyticsStudents);
        statsData = nonBonusRows.map(row => {
          const dist = distMap[row.id];
          const entry: Record<string, string | number> = {
            [t('analytics.question')]: row.name,
          };
          rubric.columns.forEach(col => {
            entry[col.name] = dist?.counts[col.id] ?? 0;
          });
          entry[t('analytics.most_picked')] = dist?.mostPicked
            ? (rubric.columns.find(c => c.id === dist.mostPicked)?.name ?? '—')
            : '—';
          return entry;
        });
      }

      if (statsData.length > 0) {
        const ws2 = XLSX.utils.json_to_sheet(statsData);
        XLSX.utils.book_append_sheet(wb, ws2, t('analytics.question_stats_sheet'));
        const colWidths2 = Object.keys(statsData[0]).map(key => ({
          wch: Math.max(key.length, 12),
        }));
        ws2['!cols'] = colWidths2;
      }

      // Download file
      XLSX.writeFile(wb, `${rubric.name}_class_results.xlsx`);
    } catch {
      toast.error('Failed to export Excel. Please try again.');
    }
  };

  if (students.length === 0) {
    return null;
  }

  return (
    <Card className="shadow-soft">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="h-5 w-5" />
              Graded Students ({students.length})
            </CardTitle>
            <CardDescription>
              Students graded with this rubric
            </CardDescription>
          </div>
          <div className="flex gap-2">
            {!hideClear && (
              <Button variant="outline" onClick={() => clearGradedStudents(rubric.id)} size="sm">
                <Trash2 className="h-4 w-4 mr-2" />
                Clear All
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <FileText className="h-4 w-4 mr-2" />
                  Export PDF
                  <ChevronDown className="ml-2 h-3 w-3 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>PDF Options</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => exportToPDF()}>
                  Download Class Bundle (All)
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Individual Students</DropdownMenuLabel>
                <div className="max-h-[200px] overflow-y-auto">
                  {students.map(student => (
                    <DropdownMenuItem key={student.id} onClick={() => exportToPDF(student.id)}>
                      {student.studentName}
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button onClick={exportToExcel} size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export Excel
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student Name</TableHead>
                <TableHead className="text-center">Score</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead>Graded At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell className="font-medium">{student.studentName}</TableCell>
                  <TableCell className="text-center">
                    <span className="font-semibold text-primary">{student.totalScore}</span>
                    <span className="text-muted-foreground text-sm"> / {rubric.totalPossiblePoints}</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <StatusBadge status={student.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(student.gradedAt), 'MMM d, yyyy HH:mm')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
