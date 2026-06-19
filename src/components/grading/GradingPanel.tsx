import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { ArrowLeft, ArrowRight, Target, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { GradingInput } from '@/components/GradingInput';
import { StudentPicker } from '@/components/grading/StudentPicker';
import { Rubric, StudentGradingData, LearningGoalRule } from '@/types/rubric';

interface GradingPanelProps {
    // Rubric & mode
    rubric: Rubric;
    isExam: boolean;
    isMastery: boolean;

    // Current grading context
    currentRow: Rubric['rows'][0];
    currentUnit: {
        id: string;
        name: string;
        rows: Rubric['rows'];
        rule?: LearningGoalRule;
    };
    currentUnitIndex: number;
    gradingUnitsCount: number;
    isFirstRow: boolean;
    isRowInRoute: boolean;

    // Student
    currentStudentName: string;
    currentStudentIndex: number;
    currentStudentData: StudentGradingData;
    studentOrder: string[];
    totalStudents: number;
    studentsGradedThisUnit: number;
    unitProgress: number;

    // Student picker (Q1)
    nameInput: string;
    onNameSelect: (name: string) => void;
    openCombobox: boolean;
    onOpenComboboxChange: (open: boolean) => void;
    activeStudentNames: string[];

    // Grading input
    selectedColumn: string | null;
    currentManualScore: number | string | undefined;
    onManualScoreChange: (val: number | string | undefined) => void;
    calculationCorrect: boolean;
    onCalculationCorrectChange: (correct: boolean) => void;
    currentCellFeedback: string;
    onCellFeedbackChange: (fb: string) => void;

    // Navigation
    isNextDisabled: boolean;
    onNext: () => void;
    onPrevious: () => void;
    onColumnSelect: (columnId: string) => void;
    onToggleNotMade: () => void;
    onMoveToNextUnit: () => void;

    // Route / Version
    onUpdateStudentContext: (field: 'selectedRoute' | 'rubricVersion' | 'className', value: string) => void;

    // Mastery
    getGoalStatus: () => boolean | null;
    currentConditionsCount: number;
    requiredConditionsCount: number;
    onMasteryRequirementToggle: (rowId: string, req: string, checked: boolean) => void;
    onUpdateStudentData: (name: string, updates: Partial<StudentGradingData>) => void;
}

export function GradingPanel({
    rubric,
    isExam,
    isMastery,
    currentRow,
    currentUnit,
    currentUnitIndex,
    gradingUnitsCount,
    isFirstRow,
    isRowInRoute,
    currentStudentName,
    currentStudentIndex,
    currentStudentData,
    studentOrder,
    totalStudents,
    studentsGradedThisUnit,
    unitProgress,
    nameInput,
    onNameSelect,
    openCombobox,
    onOpenComboboxChange,
    activeStudentNames,
    selectedColumn,
    currentManualScore,
    onManualScoreChange,
    calculationCorrect,
    onCalculationCorrectChange,
    currentCellFeedback,
    onCellFeedbackChange,
    isNextDisabled,
    onNext,
    onPrevious,
    onColumnSelect,
    onToggleNotMade,
    onMoveToNextUnit,
    onUpdateStudentContext,
    getGoalStatus,
    currentConditionsCount,
    requiredConditionsCount,
    onMasteryRequirementToggle,
    onUpdateStudentData,
}: GradingPanelProps) {
    return (
        <div className="space-y-6">
            {/* Unit Info Card */}
            <Card className="shadow-soft">
                <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                        <Target className="h-4 w-4" />
                        {isMastery ? 'Current Goal' : 'Current Item'}
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                        <p className="font-medium text-lg">{currentUnit?.name}</p>
                        <p className="text-sm text-muted-foreground mt-1">
                            Item {currentUnitIndex + 1} of {gradingUnitsCount}
                        </p>
                        {!isMastery &&
                            currentUnit.rows[0]?.calculationPoints &&
                            currentUnit.rows[0].calculationPoints! > 0 && (
                                <div className="mt-2 text-xs font-semibold text-amber-600 flex items-center gap-1">
                                    <span>⚠️ Includes {currentUnit.rows[0].calculationPoints} calculation points</span>
                                </div>
                            )}
                        {isMastery && currentUnit.rule && (
                            <div className="mt-2 space-y-1">
                                <Badge variant="outline" className="w-full justify-center">
                                    Threshold: {currentUnit.rule.threshold} / {currentUnit.rows.length} correct
                                </Badge>
                                {getGoalStatus() !== null && (
                                    <div
                                        className={cn(
                                            'text-center font-bold py-1 px-2 rounded mt-2 border transition-colors duration-300',
                                            getGoalStatus()
                                                ? 'bg-green-100 text-green-700 border-green-200'
                                                : 'bg-red-100 text-red-700 border-red-200'
                                        )}
                                    >
                                        {getGoalStatus() ? 'BEHEERST' : 'IN ONTWIKKELING'}
                                    </div>
                                )}
                                {currentUnit.rule.extraConditions.length > 0 && (
                                    <div className="text-xs text-center text-muted-foreground mt-1">
                                        Conditions: {currentConditionsCount} / {requiredConditionsCount}
                                    </div>
                                )}
                            </div>
                        )}
                        {/* Route & Version */}
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                            <div className="flex items-center gap-1 bg-muted px-2 py-1 rounded-md text-xs">
                                <span className="text-muted-foreground mr-1">Route:</span>
                                {(['orange', 'yellow', 'blue'] as const).map((color) => (
                                    <button
                                        key={color}
                                        onClick={() => onUpdateStudentContext('selectedRoute', color)}
                                        className={cn(
                                            'w-4 h-4 rounded-full border border-white/20 transition-all',
                                            color === 'orange' && 'bg-orange-500',
                                            color === 'yellow' && 'bg-yellow-500',
                                            color === 'blue' && 'bg-blue-500',
                                            currentStudentData.selectedRoute === color
                                                ? 'ring-2 ring-primary ring-offset-1'
                                                : 'opacity-30 hover:opacity-100'
                                        )}
                                        title={color}
                                    />
                                ))}
                            </div>
                            <div className="flex items-center gap-1 bg-muted px-2 py-1 rounded-md text-xs">
                                <span className="text-muted-foreground mr-1">Version:</span>
                                <div className="flex bg-background rounded border overflow-hidden">
                                    <button
                                        onClick={() => onUpdateStudentContext('rubricVersion', 'A')}
                                        className={cn(
                                            'px-2 py-0.5 hover:bg-accent transition-colors',
                                            currentStudentData.rubricVersion === 'A' &&
                                            'bg-primary text-primary-foreground font-bold'
                                        )}
                                    >
                                        A
                                    </button>
                                    <div className="w-px bg-border" />
                                    <button
                                        onClick={() => onUpdateStudentContext('rubricVersion', 'B')}
                                        className={cn(
                                            'px-2 py-0.5 hover:bg-accent transition-colors',
                                            currentStudentData.rubricVersion === 'B' &&
                                            'bg-primary text-primary-foreground font-bold'
                                        )}
                                    >
                                        B
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Unit progress */}
                    <div className="mt-4 space-y-2">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Students graded for this item</span>
                            <span className="font-medium">
                                {studentsGradedThisUnit} / {totalStudents}
                            </span>
                        </div>
                        <Progress value={unitProgress} className="h-1.5" />
                    </div>
                </CardContent>
            </Card>

            {/* Main Grading Card */}
            <Card className="shadow-soft">
                <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                        {isFirstRow ? (
                            <div className="flex items-center gap-2">
                                Grade Student
                                {currentStudentData.is_self_assessment && (
                                    <Badge variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200">
                                        🏷️ Zelfbeoordeling
                                    </Badge>
                                )}
                            </div>
                        ) : (
                            <div className="flex items-center gap-2">
                                <Users className="h-4 w-4" />
                                Grading: {currentStudentName}
                                {currentStudentData.is_self_assessment && (
                                    <Badge variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200">
                                        🏷️ Zelfbeoordeling
                                    </Badge>
                                )}
                            </div>
                        )}
                    </CardTitle>
                    {!isFirstRow && (
                        <CardDescription>
                            Student {currentStudentIndex + 1} of {studentOrder.length}
                        </CardDescription>
                    )}
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* Student picker (Q1 only) */}
                    {isFirstRow && (
                        <StudentPicker
                            nameInput={nameInput}
                            onNameSelect={onNameSelect}
                            openCombobox={openCombobox}
                            onOpenComboboxChange={onOpenComboboxChange}
                            availableStudents={activeStudentNames.filter((n) => !studentOrder.includes(n))}
                            activeStudentNames={activeStudentNames}
                            studentOrder={studentOrder}
                        />
                    )}

                    {/* Content area */}
                    <div
                        className={cn(
                            'p-4 min-h-[300px] flex flex-col items-center justify-center animate-fade-in relative',
                            !isRowInRoute && 'opacity-50 grayscale-[0.8]'
                        )}
                    >
                        {!isRowInRoute && (
                            <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                                <Badge
                                    variant="outline"
                                    className="bg-background/80 backdrop-blur-sm text-muted-foreground border-dashed"
                                >
                                    Skipped for {currentStudentData.selectedRoute} route
                                </Badge>
                            </div>
                        )}
                        <h3 className="text-xl font-semibold text-center mb-2">
                            {currentRow.name}
                            {currentRow.isBonus && (
                                <span className="ml-2 inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                                    Bonus
                                </span>
                            )}
                            {currentStudentData.notMadeRows?.[currentRow.id] && (
                                <Badge variant="destructive" className="ml-2">
                                    Niet Gemaakt
                                </Badge>
                            )}
                        </h3>

                        <div className="w-full max-w-2xl space-y-4">
                            {/* Mastery or standard/exam input */}
                            {isMastery ? (
                                <MasteryInput
                                    currentRow={currentRow}
                                    currentStudentData={currentStudentData}
                                    currentStudentName={currentStudentName}
                                    onUpdateStudentData={onUpdateStudentData}
                                    onMasteryRequirementToggle={onMasteryRequirementToggle}
                                />
                            ) : (
                                <GradingInput
                                    row={currentRow}
                                    rubric={rubric}
                                    selectedValue={isExam ? currentManualScore : selectedColumn}
                                    manualScoreOverride={currentManualScore}
                                    onManualScoreChange={onManualScoreChange}
                                    onChange={(val) => {
                                        if (isExam) {
                                            onManualScoreChange(val as number);
                                        } else {
                                            onColumnSelect(val as string);
                                        }
                                    }}
                                    isExam={isExam}
                                    cellFeedback={currentCellFeedback}
                                    onFeedbackChange={onCellFeedbackChange}
                                    calculationCorrect={calculationCorrect}
                                    onCalculationChange={onCalculationCorrectChange}
                                    readOnly={currentStudentData.notMadeRows?.[currentRow.id]}
                                    version={currentStudentData.rubricVersion}
                                />
                            )}

                            {/* Not Made toggle */}
                            <div className="flex justify-center">
                                <Button
                                    variant={currentStudentData.notMadeRows?.[currentRow.id] ? 'destructive' : 'ghost'}
                                    size="sm"
                                    onClick={onToggleNotMade}
                                    title="Mark as Not Made / N.v.t."
                                    className="opacity-70 hover:opacity-100"
                                >
                                    {currentStudentData.notMadeRows?.[currentRow.id]
                                        ? 'Mark as Made'
                                        : 'Mark as Not Made / N.v.t.'}
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Navigation buttons */}
                    <div className="flex gap-4 mt-4">
                        <Button
                            onClick={onPrevious}
                            disabled={currentStudentIndex === 0 && isFirstRow}
                            variant="outline"
                            className="flex-1 gap-2"
                            size="lg"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Previous
                        </Button>
                        <Button
                            onClick={onNext}
                            disabled={isNextDisabled}
                            className="flex-[2] gap-2"
                            size="lg"
                        >
                            Next Student
                            <ArrowRight className="h-4 w-4" />
                        </Button>
                    </div>

                    {/* Finish Q1 stack button */}
                    {isFirstRow && studentOrder.length > 0 && (
                        <div className="flex justify-center mt-6">
                            <Button onClick={onMoveToNextUnit} variant="secondary" className="w-full sm:w-1/2 gap-2">
                                Klaar met Stapel ({studentOrder.length} lln) - Volgende Vraag{' '}
                                <ArrowRight className="h-4 w-4" />
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

// ── Internal: MasteryInput ──────────────────────────────────────────────────

interface MasteryInputProps {
    currentRow: Rubric['rows'][0];
    currentStudentData: StudentGradingData;
    currentStudentName: string;
    onUpdateStudentData: (name: string, updates: Partial<StudentGradingData>) => void;
    onMasteryRequirementToggle: (rowId: string, req: string, checked: boolean) => void;
}

function MasteryInput({
    currentRow,
    currentStudentData,
    currentStudentName,
    onUpdateStudentData,
    onMasteryRequirementToggle,
}: MasteryInputProps) {
    return (
        <div className="bg-card border rounded-lg p-6 space-y-6 shadow-sm">
            {/* Pass/Fail buttons */}
            <div className="flex justify-center gap-4">
                <Button
                    variant={currentStudentData.rowScores?.[currentRow.id] === 1 ? 'default' : 'outline'}
                    className={cn(
                        'gap-2 px-6 py-3 text-lg font-semibold transition-all',
                        currentStudentData.rowScores?.[currentRow.id] === 1
                            ? 'bg-green-600 hover:bg-green-700 text-white border-green-600'
                            : 'hover:bg-green-50 hover:border-green-300'
                    )}
                    onClick={() => {
                        onUpdateStudentData(currentStudentName, {
                            rowScores: { ...currentStudentData.rowScores, [currentRow.id]: 1 },
                        });
                    }}
                >
                    ✅ Goed
                </Button>
                <Button
                    variant={currentStudentData.rowScores?.[currentRow.id] === 0 ? 'default' : 'outline'}
                    className={cn(
                        'gap-2 px-6 py-3 text-lg font-semibold transition-all',
                        currentStudentData.rowScores?.[currentRow.id] === 0
                            ? 'bg-red-600 hover:bg-red-700 text-white border-red-600'
                            : 'hover:bg-red-50 hover:border-red-300'
                    )}
                    onClick={() => {
                        onUpdateStudentData(currentStudentName, {
                            rowScores: { ...currentStudentData.rowScores, [currentRow.id]: 0 },
                        });
                    }}
                >
                    ❌ Fout
                </Button>
            </div>

            {/* Requirements checklist */}
            {currentRow.requirements && currentRow.requirements.length > 0 && (
                <>
                    <div className="text-center space-y-1 pt-4 border-t">
                        <h4 className="font-medium text-lg">Beoordelingscriteria</h4>
                        <p className="text-sm text-muted-foreground">
                            {currentRow.minRequirements
                                ? `Benodigd: ${currentRow.minRequirements} van ${currentRow.requirements.length}`
                                : `Minimaal 1 van de ${currentRow.requirements.length} punten vereist.`}
                        </p>
                    </div>
                    <div className="space-y-3">
                        {currentRow.requirements.map((req, idx) => {
                            const isChecked =
                                currentStudentData.metRequirements?.[currentRow.id]?.includes(req) || false;
                            return (
                                <div
                                    key={idx}
                                    className="flex items-start gap-3 p-3 rounded-md hover:bg-accent/50 transition-colors border border-transparent hover:border-accent"
                                >
                                    <Checkbox
                                        id={`req-${idx}`}
                                        checked={isChecked}
                                        onCheckedChange={(checked) => {
                                            onMasteryRequirementToggle(currentRow.id, req, !!checked);
                                        }}
                                        className="mt-1 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                    />
                                    <div className="grid gap-1.5 leading-none">
                                        <Label
                                            htmlFor={`req-${idx}`}
                                            className={cn(
                                                'text-sm font-medium leading-normal cursor-pointer',
                                                isChecked ? 'text-foreground' : 'text-muted-foreground'
                                            )}
                                        >
                                            {req}
                                        </Label>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            {/* Result summary */}
            <div
                className={cn(
                    'mt-4 p-3 rounded-md text-center font-bold text-sm border transition-all duration-300',
                    currentStudentData.rowScores?.[currentRow.id] === 1
                        ? 'bg-green-100 text-green-700 border-green-200'
                        : currentStudentData.rowScores?.[currentRow.id] === 0
                            ? 'bg-red-100 text-red-700 border-red-200'
                            : 'bg-muted text-muted-foreground border-transparent'
                )}
            >
                {currentStudentData.rowScores?.[currentRow.id] === 1
                    ? '✅ GOED (1 Punt)'
                    : currentStudentData.rowScores?.[currentRow.id] === 0
                        ? '❌ FOUT (0 Punten)'
                        : 'Nog niet beoordeeld'}
            </div>
        </div>
    );
}
