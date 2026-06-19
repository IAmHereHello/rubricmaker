import { Button } from '@/components/ui/button';
import { History, Pencil } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { GradingInput } from '@/components/GradingInput';
import { Rubric, StudentGradingData } from '@/types/rubric';

interface HistoryPanelProps {
    rubric: Rubric;
    currentRowIndex: number;
    currentStudentData: StudentGradingData;
    isExam: boolean;
    onHistoryEdit: (histRowId: string, val: string | number, fb?: string, correct?: boolean) => void;
}

export function HistoryPanel({
    rubric,
    currentRowIndex,
    currentStudentData,
    isExam,
    onHistoryEdit,
}: HistoryPanelProps) {
    if (currentRowIndex === 0) return null;

    return (
        <div className="mt-8 pt-6 border-t">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground mb-4">
                <History className="h-4 w-4" />
                History & Context (This Student)
            </h4>
            <div className="space-y-3">
                {rubric.rows
                    .slice(0, currentRowIndex)
                    .reverse()
                    .map((histRow) => {
                        const histSelectionIdx = currentStudentData.selections?.[histRow.id];
                        const histScore = currentStudentData.rowScores?.[histRow.id];
                        const histCol = rubric.columns.find((c) => c.id === histSelectionIdx);

                        const displayValue = isExam
                            ? histScore !== undefined
                                ? `${histScore} / ${histRow.maxPoints || '?'}`
                                : 'Not Graded'
                            : histCol
                                ? `${histCol.name} (${histCol.points}pts)`
                                : 'Not Graded';

                        return (
                            <div
                                key={histRow.id}
                                className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border group hover:bg-muted/60 transition-colors"
                            >
                                <div className="flex-1">
                                    <p className="text-sm font-medium">{histRow.name}</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">{displayValue}</p>
                                </div>

                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-80 sm:w-96 p-4" side="left">
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between border-b pb-2">
                                                <h4 className="font-semibold text-sm">Edit: {histRow.name}</h4>
                                            </div>
                                            <GradingInput
                                                row={histRow}
                                                rubric={rubric}
                                                selectedValue={isExam ? histScore : histSelectionIdx}
                                                isExam={isExam}
                                                version={currentStudentData.rubricVersion}
                                                onChange={(val, fb, correct) => {
                                                    onHistoryEdit(histRow.id, val, fb, correct);
                                                }}
                                            />
                                        </div>
                                    </PopoverContent>
                                </Popover>
                            </div>
                        );
                    })}
            </div>
        </div>
    );
}
