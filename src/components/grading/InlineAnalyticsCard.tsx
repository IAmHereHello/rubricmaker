import React, { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Rubric, Row, StudentGradingData } from '@/types/rubric';
import {
  AnalyticsStudent,
  perQuestionAverage,
  perQuestionCorrectRate,
  perRowMasteryRate,
} from '@/lib/rubric-analytics';
import { useLanguage } from '@/contexts/LanguageContext';

interface Props {
  rubric: Rubric;
  currentRow: Row | undefined;
  studentsData: Map<string, StudentGradingData>;
  isExam: boolean;
  isMastery: boolean;
}

function InlineAnalyticsCardInner({ rubric, currentRow, studentsData, isExam, isMastery }: Props) {
  const { t } = useLanguage();

  const analyticsStudents = useMemo((): AnalyticsStudent[] =>
    Array.from(studentsData.values()).map((s): AnalyticsStudent => ({
      id: s.studentName,
      studentName: s.studentName,
      selections: s.selections,
      calculationCorrect: s.calculationCorrect,
      cellFeedback: s.cellFeedback,
      generalFeedback: s.generalFeedback,
      totalScore: 0,
      status: 'development' as const,
      statusLabel: '',
      gradedAt: new Date(0),
      className: s.className,
      rowScores: s.rowScores,
      extraConditionsMet: s.extraConditionsMet,
      metRequirements: s.metRequirements,
      selectedRoute: s.selectedRoute,
      rubricVersion: s.rubricVersion,
      is_self_assessment: s.is_self_assessment,
      sessionStudentId: s.sessionStudentId,
      notMadeRows: s.notMadeRows,
    })),
  [studentsData]);

  const metrics = useMemo(() => {
    if (!currentRow || currentRow.isBonus) return null;
    if (!isExam && !isMastery) return null;

    if (isExam) {
      const avgAll = perQuestionAverage(rubric, analyticsStudents);
      const corrAll = perQuestionCorrectRate(rubric, analyticsStudents);
      const avg = avgAll[currentRow.id];
      const corr = corrAll[currentRow.id];
      if (!avg || avg.n < 3) return null;
      return { type: 'exam' as const, avg, corr };
    } else {
      const mrAll = perRowMasteryRate(rubric, analyticsStudents);
      const mr = mrAll[currentRow.id];
      if (!mr || mr.total < 3) return null;
      return { type: 'mastery' as const, mr };
    }
  }, [rubric, analyticsStudents, currentRow, isExam, isMastery]);

  if (!metrics || !currentRow) return null;

  const isLow =
    metrics.type === 'exam' ? metrics.avg.avgPercent < 0.5 : metrics.mr.percent < 0.5;

  return (
    <Card className={`shadow-soft mt-4${isLow ? ' bg-destructive/10' : ''}`}>
      <CardContent className="pt-4 pb-4">
        <p className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-1.5">
          {t('analytics.class_so_far')}: {currentRow.name}
          {isLow && (
            <Tooltip>
              <TooltipTrigger asChild>
                <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
              </TooltipTrigger>
              <TooltipContent side="right">
                {t('analytics.outlier_tooltip')}
              </TooltipContent>
            </Tooltip>
          )}
        </p>
        {metrics.type === 'exam' && (
          <div className="text-sm text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
            <span>
              {t('analytics.avg_points')}: {metrics.avg.avgPoints.toFixed(2)} / {metrics.avg.maxPoints}
            </span>
            <span>
              {t('analytics.avg_percent')}: {(metrics.avg.avgPercent * 100).toFixed(1)}%
            </span>
            <span>
              {t('analytics.correct_percent')}:{' '}
              {metrics.corr ? `${(metrics.corr.percent * 100).toFixed(1)}%` : '—'}
            </span>
            <span>
              {t('analytics.n')}={metrics.avg.n}
            </span>
          </div>
        )}
        {metrics.type === 'mastery' && (
          <div className="text-sm text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
            <span>
              {(metrics.mr.percent * 100).toFixed(1)}% {t('analytics.mastered_percent')}
            </span>
            <span>
              {t('analytics.n')}={metrics.mr.total}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

InlineAnalyticsCardInner.displayName = 'InlineAnalyticsCard';
export const InlineAnalyticsCard = React.memo(InlineAnalyticsCardInner);
