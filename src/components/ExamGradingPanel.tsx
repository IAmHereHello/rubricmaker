import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Rubric } from '@/types/rubric';

interface ExamGradingPanelProps {
    rubric: Rubric;
    manualScores: { [rowId: string]: number | string };
    rowScores: { [rowId: string]: number };
    totalScore: number;
    getCellFeedback: (rowId: string, columnId: string) => string;
    setCellFeedbackValue: (rowId: string, columnId: string, feedback: string) => void;
    onScoreChange: (rowId: string, value: string) => void;
    onScoreClear: (rowId: string) => void;
}

export function ExamGradingPanel({
    rubric,
    manualScores,
    rowScores,
    totalScore,
    getCellFeedback,
    setCellFeedbackValue,
    onScoreChange,
    onScoreClear,
}: ExamGradingPanelProps) {
    return (
        <Card className="shadow-soft overflow-hidden">
            <CardContent className="p-0">
                <ScrollArea className="w-full whitespace-nowrap">
                    <div className="min-w-max p-4">
                        <table className="w-full border-collapse">
                            <thead>
                                <tr>
                                    <th className="sticky top-0 left-0 z-30 bg-card p-4 text-left font-semibold border-b min-w-[180px] shadow-[0_1px_2px_rgba(0,0,0,0.1)]">
                                        Learning Goal
                                    </th>
                                    <th className="sticky top-0 z-20 bg-card p-4 text-left font-semibold border-b shadow-[0_1px_2px_rgba(0,0,0,0.1)] w-full">
                                        Instructions / Points
                                    </th>
                                    <th className="sticky top-0 z-20 bg-card p-4 text-center font-semibold border-b min-w-[80px] shadow-[0_1px_2px_rgba(0,0,0,0.1)]">
                                        Score
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {rubric.rows.map((row) => (
                                    <tr key={row.id} className="group">
                                        <td className="sticky left-0 z-10 bg-card p-4 font-medium border-b group-hover:bg-muted/50 transition-colors">
                                            {row.name}
                                            {row.learningGoal && (
                                                <div className="text-xs text-muted-foreground font-normal mt-1 flex items-center gap-1">
                                                    <Check className="h-3 w-3" />
                                                    {row.learningGoal}
                                                </div>
                                            )}
                                        </td>
                                        <td className="border-b p-4">
                                            <div className="flex flex-col gap-3">
                                                {row.description && (
                                                    <p className="text-sm text-muted-foreground">{row.description}</p>
                                                )}
                                                <div className="flex items-center gap-4">
                                                    <div className="flex-1 max-w-[200px]">
                                                        <Label htmlFor={`score-${row.id}`} className="sr-only">Score</Label>
                                                        <div className="relative">
                                                            <Input
                                                                id={`score-${row.id}`}
                                                                type="number"
                                                                min="0"
                                                                max={row.maxPoints || 100}
                                                                step="0.5"
                                                                placeholder={`Max ${row.maxPoints}`}
                                                                value={manualScores[row.id] !== undefined ? manualScores[row.id] : ''}
                                                                onChange={(e) => {
                                                                    if (e.target.value === '') {
                                                                        onScoreClear(row.id);
                                                                    } else {
                                                                        onScoreChange(row.id, e.target.value);
                                                                    }
                                                                }}
                                                            />
                                                            <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">
                                                                / {row.maxPoints}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <Popover>
                                                        <PopoverTrigger asChild>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className={cn(getCellFeedback(row.id, 'manual') && 'text-primary')}
                                                            >
                                                                <MessageSquare className="h-4 w-4" />
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-80">
                                                            <div className="space-y-2">
                                                                <Label>Comment on "{row.name}"</Label>
                                                                <Textarea
                                                                    placeholder="Feedback..."
                                                                    value={getCellFeedback(row.id, 'manual')}
                                                                    onChange={(e) => setCellFeedbackValue(row.id, 'manual', e.target.value)}
                                                                />
                                                            </div>
                                                        </PopoverContent>
                                                    </Popover>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="border-b p-4 text-center">
                                            <span className={cn(
                                                'inline-flex h-10 w-16 items-center justify-center rounded-lg font-bold transition-all',
                                                rowScores[row.id] > 0 ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                                            )}>
                                                {rowScores[row.id] || 0}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td
                                        colSpan={2}
                                        className="sticky left-0 bg-card p-4 text-right font-semibold"
                                    >
                                        Total Score:
                                    </td>
                                    <td className="p-4 text-center">
                                        <span className="inline-flex h-12 w-20 items-center justify-center rounded-lg bg-primary text-xl font-bold text-primary-foreground">
                                            {totalScore}
                                        </span>
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    );
}
