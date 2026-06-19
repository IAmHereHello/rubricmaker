import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Rubric } from '@/types/rubric';

interface StandardGradingPanelProps {
    rubric: Rubric;
    selections: { [rowId: string]: string };
    rowScores: { [rowId: string]: number };
    totalScore: number;
    onCellClick: (rowId: string, columnId: string) => void;
    getCriteriaValue: (rowId: string, columnId: string) => string;
    getCellFeedback: (rowId: string, columnId: string) => string;
    setCellFeedbackValue: (rowId: string, columnId: string, feedback: string) => void;
}

export function StandardGradingPanel({
    rubric,
    selections,
    rowScores,
    totalScore,
    onCellClick,
    getCriteriaValue,
    getCellFeedback,
    setCellFeedbackValue,
}: StandardGradingPanelProps) {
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
                                    {rubric.columns.map((col) => (
                                        <th
                                            key={col.id}
                                            className="sticky top-0 z-20 bg-card p-4 text-center font-semibold border-b min-w-[150px] shadow-[0_1px_2px_rgba(0,0,0,0.1)]"
                                        >
                                            {col.name}
                                            <span className="block text-xs font-normal text-muted-foreground">
                                                {col.points} pts
                                            </span>
                                        </th>
                                    ))}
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
                                        </td>
                                        {rubric.columns.map((col) => {
                                            const isSelected = selections[row.id] === col.id;
                                            const criteria = getCriteriaValue(row.id, col.id);
                                            const feedback = getCellFeedback(row.id, col.id);
                                            return (
                                                <td key={col.id} className="border-b p-2">
                                                    <div className="relative">
                                                        <button
                                                            onClick={() => onCellClick(row.id, col.id)}
                                                            className={cn(
                                                                'w-full min-h-[80px] rounded-lg border-2 p-3 text-sm transition-all duration-200',
                                                                'hover:border-primary/50 hover:bg-primary/5',
                                                                isSelected
                                                                    ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                                                                    : 'border-transparent bg-muted/30'
                                                            )}
                                                        >
                                                            {isSelected && (
                                                                <div className="flex items-center justify-center mb-2">
                                                                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                                        <Check className="h-4 w-4" />
                                                                    </div>
                                                                </div>
                                                            )}
                                                            <p className={cn(
                                                                'text-xs leading-relaxed',
                                                                isSelected ? 'text-foreground' : 'text-muted-foreground'
                                                            )}>
                                                                {criteria || <em className="opacity-50">No criteria</em>}
                                                            </p>
                                                        </button>

                                                        {isSelected && (
                                                            <Popover>
                                                                <PopoverTrigger asChild>
                                                                    <button
                                                                        className={cn(
                                                                            'absolute top-1 right-1 p-1.5 rounded-full transition-colors',
                                                                            feedback
                                                                                ? 'bg-amber-500 text-white'
                                                                                : 'bg-muted hover:bg-muted-foreground/20 text-muted-foreground'
                                                                        )}
                                                                        onClick={(e) => e.stopPropagation()}
                                                                    >
                                                                        <MessageSquare className="h-3.5 w-3.5" />
                                                                    </button>
                                                                </PopoverTrigger>
                                                                <PopoverContent className="w-64" onClick={(e) => e.stopPropagation()}>
                                                                    <div className="space-y-2">
                                                                        <Label className="text-xs font-medium">Cell Feedback</Label>
                                                                        <Textarea
                                                                            placeholder="Add specific feedback for this cell..."
                                                                            value={feedback}
                                                                            onChange={(e) => setCellFeedbackValue(row.id, col.id, e.target.value)}
                                                                            className="min-h-[80px] text-sm"
                                                                        />
                                                                    </div>
                                                                </PopoverContent>
                                                            </Popover>
                                                        )}
                                                    </div>
                                                </td>
                                            );
                                        })}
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
                                        colSpan={rubric.columns.length + 1}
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
