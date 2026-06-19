import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Rubric } from '@/types/rubric';
import { useHorizontalGrading } from '@/hooks/useHorizontalGrading';
import { GradingHeader } from '@/components/grading/GradingHeader';
import { GradingPanel } from '@/components/grading/GradingPanel';
import { HistoryPanel } from '@/components/grading/HistoryPanel';
import { InlineAnalyticsCard } from '@/components/grading/InlineAnalyticsCard';
import { CreateClassDialog } from '@/components/CreateClassDialog';

interface HorizontalGradingViewProps {
  rubric: Rubric;
  initialStudentNames: string[];
  className: string;
  onStartReview: () => void;
}

export function HorizontalGradingView({
  rubric,
  initialStudentNames,
  className,
  onStartReview,
}: HorizontalGradingViewProps) {
  const navigate = useNavigate();
  const g = useHorizontalGrading({ rubric, initialStudentNames, className });

  return (
    <div className="min-h-screen bg-background">
      <CreateClassDialog
        open={g.showCreateClassDialog}
        onOpenChange={g.setShowCreateClassDialog}
        rubricId={rubric.id}
        onClassCreated={g.handleClassCreated}
      />

      <GradingHeader
        rubricName={rubric.name}
        progressPercent={g.progressPercent}
        autosaveEnabled={g.autosaveEnabled}
        onAutosaveChange={g.setAutosaveEnabled}
        hasUnsavedChanges={g.hasUnsavedChanges}
        onSaveAndExit={g.handleSaveAndExit}
        onBack={() => navigate('/')}
        availableSessions={g.availableSessions}
        selectedSessionId={g.selectedSessionId}
        onSessionChange={g.handleSessionChange}
        onCreateClass={() => g.setShowCreateClassDialog(true)}
        activeStudentCount={g.activeStudentNames.length}
      />

      <div className="container mx-auto px-4 py-6">
        {/* Overall Progress */}
        <Card className="shadow-soft mb-6">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Overall Progress</span>
                <span className="font-medium">{Math.round(g.progressPercent)}%</span>
              </div>
              <Progress value={g.progressPercent} className="h-2" />
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>Row {g.currentRowIndex + 1} of {rubric.rows.length}</span>
                <span>{g.completedCells} of {g.totalCells} cells</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Main Grading */}
        <GradingPanel
          rubric={rubric}
          isExam={g.isExam}
          isMastery={g.isMastery}
          currentRow={g.currentRow}
          currentUnit={g.currentUnit}
          currentUnitIndex={g.currentUnitIndex}
          gradingUnitsCount={g.gradingUnits.length}
          isFirstRow={g.isFirstRow}
          isRowInRoute={g.isRowInRoute}
          currentStudentName={g.currentStudentName}
          currentStudentIndex={g.currentStudentIndex}
          currentStudentData={g.currentStudentData}
          studentOrder={g.studentOrder}
          totalStudents={g.totalStudents}
          studentsGradedThisUnit={g.studentsGradedThisUnit}
          unitProgress={g.unitProgress}
          nameInput={g.nameInput}
          onNameSelect={g.setNameInput}
          openCombobox={g.openCombobox}
          onOpenComboboxChange={g.setOpenCombobox}
          activeStudentNames={g.activeStudentNames}
          selectedColumn={g.selectedColumn}
          currentManualScore={g.currentManualScore}
          onManualScoreChange={g.setCurrentManualScore}
          calculationCorrect={g.calculationCorrect}
          onCalculationCorrectChange={g.setCalculationCorrect}
          currentCellFeedback={g.currentCellFeedback}
          onCellFeedbackChange={g.setCurrentCellFeedback}
          isNextDisabled={g.isNextDisabled}
          onNext={() => g.handleNextStudent()}
          onPrevious={g.handlePreviousStudent}
          onColumnSelect={g.handleColumnSelect}
          onToggleNotMade={g.handleToggleNotMade}
          onMoveToNextUnit={g.moveToNextUnit}
          onUpdateStudentContext={g.handleUpdateStudentContext}
          getGoalStatus={g.getGoalStatus}
          currentConditionsCount={g.currentConditionsCount}
          requiredConditionsCount={g.requiredConditionsCount}
          onMasteryRequirementToggle={g.handleMasteryRequirementToggle}
          onUpdateStudentData={g.updateStudentData}
        />

        {/* History panel (Q2+) */}
        <HistoryPanel
          rubric={rubric}
          currentRowIndex={g.currentRowIndex}
          currentStudentData={g.currentStudentData}
          isExam={g.isExam}
          onHistoryEdit={g.handleHistoryEdit}
        />

        {/* Inline class analytics card */}
        <InlineAnalyticsCard
          rubric={rubric}
          currentRow={g.currentRow}
          studentsData={g.studentsData}
          isExam={g.isExam}
          isMastery={g.isMastery}
        />
      </div>

      {/* Completion Dialog */}
      <Dialog open={g.showCompletionDialog} onOpenChange={g.setShowCompletionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Grading Complete!</DialogTitle>
            <DialogDescription>
              You have graded all students. What would you like to do?
            </DialogDescription>
          </DialogHeader>
          <div className="py-2 text-sm text-muted-foreground">
            Your data will be saved locally before proceeding.
          </div>
          <DialogFooter className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={g.handleFinishGrading}>
              Save & Quit
            </Button>
            <Button
              onClick={async () => {
                await g.handleStartReview();
                onStartReview();
              }}
            >
              Start Review Mode
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
