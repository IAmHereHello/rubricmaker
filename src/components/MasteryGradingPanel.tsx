import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { Rubric } from '@/types/rubric';

interface MasteryGradingPanelProps {
    rubric: Rubric;
    manualScores: { [rowId: string]: number | string };
    rowScores: { [rowId: string]: number };
    totalScore: number;
    metRequirements: { [rowId: string]: string[] };
    onScoreChange: (rowId: string, score: number) => void;
    onMetRequirementsChange: (rowId: string, reqs: string[]) => void;
}

export function MasteryGradingPanel({
    rubric,
    manualScores,
    rowScores,
    totalScore,
    metRequirements,
    onScoreChange,
    onMetRequirementsChange,
}: MasteryGradingPanelProps) {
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
                                        Beoordeling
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
                                        </td>
                                        <td className="border-b p-4">
                                            <div className="flex flex-col gap-4">
                                                <div className="flex gap-4">
                                                    <Button
                                                        variant={manualScores[row.id] === 1 ? 'default' : 'outline'}
                                                        className={cn(
                                                            'gap-2 px-4 py-2 font-semibold transition-all',
                                                            manualScores[row.id] === 1
                                                                ? 'bg-green-600 hover:bg-green-700 text-white border-green-600'
                                                                : 'hover:bg-green-50 hover:border-green-300'
                                                        )}
                                                        onClick={() => onScoreChange(row.id, 1)}
                                                    >
                                                        ✅ Goed
                                                    </Button>
                                                    <Button
                                                        variant={manualScores[row.id] === 0 ? 'default' : 'outline'}
                                                        className={cn(
                                                            'gap-2 px-4 py-2 font-semibold transition-all',
                                                            manualScores[row.id] === 0
                                                                ? 'bg-red-600 hover:bg-red-700 text-white border-red-600'
                                                                : 'hover:bg-red-50 hover:border-red-300'
                                                        )}
                                                        onClick={() => onScoreChange(row.id, 0)}
                                                    >
                                                        ❌ Fout
                                                    </Button>
                                                </div>

                                                {row.requirements && row.requirements.length > 0 && (
                                                    <div className="border-t pt-3 space-y-2">
                                                        <p className="text-sm text-muted-foreground">
                                                            {row.minRequirements
                                                                ? `Benodigd: ${row.minRequirements} van ${row.requirements.length}`
                                                                : 'Criteria:'}
                                                        </p>
                                                        <div className="space-y-2">
                                                            {row.requirements.map((req, idx) => {
                                                                const isChecked = metRequirements[row.id]?.includes(req) || false;
                                                                return (
                                                                    <div key={idx} className="flex items-center gap-2">
                                                                        <Checkbox
                                                                            id={`req-${row.id}-${idx}`}
                                                                            checked={isChecked}
                                                                            onCheckedChange={(checked) => {
                                                                                const current = metRequirements[row.id] || [];
                                                                                const newReqs = checked
                                                                                    ? current.includes(req) ? current : [...current, req]
                                                                                    : current.filter((r) => r !== req);
                                                                                onMetRequirementsChange(row.id, newReqs);
                                                                                const minReq = row.minRequirements || 1;
                                                                                onScoreChange(row.id, newReqs.length >= minReq ? 1 : 0);
                                                                            }}
                                                                        />
                                                                        <Label htmlFor={`req-${row.id}-${idx}`} className="text-sm cursor-pointer">
                                                                            {req}
                                                                        </Label>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}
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
