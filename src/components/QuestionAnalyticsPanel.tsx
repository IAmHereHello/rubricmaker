import React, { useMemo, useState } from 'react';
import { Rubric, GradedStudent } from '@/types/rubric';
import {
  AnalyticsStudent,
  classAverage,
  perQuestionAverage,
  perQuestionCorrectRate,
  perRowColumnDistribution,
  perRowMasteryRate,
  perCalculationPointRate,
} from '@/lib/rubric-analytics';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import type { ChartConfig } from '@/components/ui/chart';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { AlertTriangle } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export interface QuestionAnalyticsPanelProps {
  rubric: Rubric;
  students: GradedStudent[];
}

type ExamSortKey = 'name' | 'avgPoints' | 'avgPercent' | 'correctPercent' | 'n';
type SortDir = 'asc' | 'desc';
type ThresholdValue = 0.8 | 0.9 | 1.0;

const THRESHOLD_VALUES: readonly ThresholdValue[] = [0.8, 0.9, 1.0];

function SortableHead({
  label,
  col,
  active,
  dir,
  onSort,
}: {
  label: string;
  col: ExamSortKey;
  active: ExamSortKey;
  dir: SortDir;
  onSort: (k: ExamSortKey) => void;
}) {
  const isActive = col === active;
  const indicator = isActive ? (dir === 'asc' ? ' ↑' : ' ↓') : '';
  return (
    <TableHead
      role="button"
      tabIndex={0}
      className="cursor-pointer select-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => onSort(col)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSort(col);
        }
      }}
    >
      {label}
      {indicator}
    </TableHead>
  );
}

function BarTooltip({
  active,
  payload,
  unit,
}: {
  active?: boolean;
  payload?: Array<{ payload: Record<string, unknown>; value?: number | string }>;
  unit: string;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <p className="font-medium">{String(item.payload['fullName'] ?? '')}</p>
      <p className="font-mono tabular-nums">
        {Number(item.value).toFixed(0)}
        {unit}
      </p>
    </div>
  );
}

const QuestionAnalyticsPanel = React.memo(function QuestionAnalyticsPanel({
  rubric,
  students,
}: QuestionAnalyticsPanelProps) {
  const { t } = useLanguage();
  const analyticsStudents = students as AnalyticsStudent[];

  const [threshold, setThreshold] = useState<ThresholdValue>(1.0);
  const [sortKey, setSortKey] = useState<ExamSortKey>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const isExam = rubric.type === 'exam';
  const isMastery = rubric.gradingMethod === 'mastery';
  const isStandard = !isExam && !isMastery && rubric.columns.length > 0;

  const classAvgResult = useMemo(
    () => classAverage(rubric, analyticsStudents),
    [rubric, analyticsStudents],
  );

  const examAvg = useMemo(
    () => (isExam ? perQuestionAverage(rubric, analyticsStudents) : {}),
    [rubric, analyticsStudents, isExam],
  );

  const examCorrect = useMemo(
    () =>
      isExam
        ? perQuestionCorrectRate(rubric, analyticsStudents, { threshold })
        : {},
    [rubric, analyticsStudents, threshold, isExam],
  );

  const calcRate = useMemo(
    () => (isExam ? perCalculationPointRate(rubric, analyticsStudents) : {}),
    [rubric, analyticsStudents, isExam],
  );

  const colDist = useMemo(
    () =>
      isStandard ? perRowColumnDistribution(rubric, analyticsStudents) : {},
    [rubric, analyticsStudents, isStandard],
  );

  const masteryRate = useMemo(
    () => (isMastery ? perRowMasteryRate(rubric, analyticsStudents) : {}),
    [rubric, analyticsStudents, isMastery],
  );

  const nonBonusRows = useMemo(
    () => rubric.rows.filter((r) => !r.isBonus),
    [rubric],
  );

  const outlierRows = useMemo((): Set<string> => {
    if (!isExam) return new Set<string>();
    const out = new Set<string>();
    for (const row of nonBonusRows) {
      const avg = examAvg[row.id];
      if (!avg) continue;
      if (avg.avgPercent < 0.5) {
        out.add(row.id);
        continue;
      }
      const scores: number[] = [];
      for (const s of analyticsStudents) {
        if (s.is_self_assessment) continue;
        if (s.notMadeRows?.[row.id]) continue;
        const raw = s.rowScores?.[row.id];
        if (raw === undefined || raw === null) continue;
        const num = Number(raw);
        if (!Number.isFinite(num)) continue;
        scores.push(num);
      }
      if (scores.length < 2) continue;
      const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
      if (mean === 0) continue;
      const variance =
        scores.reduce((a, b) => a + b * b, 0) / scores.length - mean * mean;
      const stdev = Math.sqrt(Math.max(0, variance));
      if (stdev / mean > 0.5) out.add(row.id);
    }
    return out;
  }, [nonBonusRows, analyticsStudents, examAvg, isExam]);

  const handleSort = (key: ExamSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const sortedExamRows = useMemo(() => {
    return [...nonBonusRows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortKey === 'avgPoints') {
        cmp = (examAvg[a.id]?.avgPoints ?? 0) - (examAvg[b.id]?.avgPoints ?? 0);
      } else if (sortKey === 'avgPercent') {
        cmp =
          (examAvg[a.id]?.avgPercent ?? 0) - (examAvg[b.id]?.avgPercent ?? 0);
      } else if (sortKey === 'correctPercent') {
        cmp =
          (examCorrect[a.id]?.percent ?? 0) -
          (examCorrect[b.id]?.percent ?? 0);
      } else {
        cmp = (examAvg[a.id]?.n ?? 0) - (examAvg[b.id]?.n ?? 0);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [nonBonusRows, examAvg, examCorrect, sortKey, sortDir]);

  const examChartData = useMemo(
    () =>
      nonBonusRows.map((row) => ({
        name: row.name.length > 18 ? `${row.name.slice(0, 18)}\u2026` : row.name,
        fullName: row.name,
        avgPercent: Math.round((examAvg[row.id]?.avgPercent ?? 0) * 100),
      })),
    [nonBonusRows, examAvg],
  );

  const masteryChartData = useMemo(
    () =>
      nonBonusRows.map((row) => ({
        name: row.name.length > 18 ? `${row.name.slice(0, 18)}\u2026` : row.name,
        fullName: row.name,
        masteredPercent: Math.round((masteryRate[row.id]?.percent ?? 0) * 100),
      })),
    [nonBonusRows, masteryRate],
  );

  const examChartConfig: ChartConfig = {
    avgPercent: { label: t('analytics.avg_percent'), color: 'hsl(var(--primary))' },
  };

  const masteryChartConfig: ChartConfig = {
    masteredPercent: {
      label: t('analytics.mastered_percent'),
      color: 'hsl(var(--primary))',
    },
  };

  const calcRows = useMemo(
    () => rubric.rows.filter((r) => (r.calculationPoints ?? 0) > 0 && !r.isBonus),
    [rubric],
  );

  const isEmpty = students.length < 3;
  const hasStudents = students.length > 0;

  const thresholdLabel = (th: ThresholdValue): string => {
    if (th === 0.8) return t('analytics.threshold_80');
    if (th === 0.9) return t('analytics.threshold_90');
    return t('analytics.threshold_100');
  };

  return (
    <div className="space-y-4">
      {/* Class average badge */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">{t('analytics.class_average')}</span>
        <Badge variant="secondary" className="px-3 py-0.5 text-sm">
          {(classAvgResult.mean * 100).toFixed(1)}%
        </Badge>
        <span className="text-xs text-muted-foreground">
          n&nbsp;=&nbsp;{classAvgResult.n}
        </span>
      </div>

      {/* Empty message */}
      {isEmpty && (
        <p className="rounded-md border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          {t('analytics.empty_message')}
        </p>
      )}

      {/* Threshold selector — exam only */}
      {isExam && !isEmpty && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {t('analytics.threshold_label')}:
          </span>
          {THRESHOLD_VALUES.map((th) => (
            <Button
              key={th}
              size="sm"
              variant={threshold === th ? 'default' : 'outline'}
              onClick={() => setThreshold(th)}
            >
              {thresholdLabel(th)}
            </Button>
          ))}
        </div>
      )}

      {/* ── Exam mode ── */}
      {isExam &&
        (hasStudents && isEmpty ? (
          <div>
            <p className="mb-2 text-sm font-medium">
              {t('analytics.raw_distribution')}
            </p>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('analytics.question')}</TableHead>
                    {students.map((s) => (
                      <TableHead key={s.id}>{s.studentName}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nonBonusRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.name}</TableCell>
                      {students.map((s) => {
                        const ana = s as AnalyticsStudent;
                        return (
                          <TableCell key={s.id}>
                            {ana.notMadeRows?.[row.id]
                              ? '—'
                              : (s.rowScores?.[row.id] ?? '—')}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : !isEmpty ? (
          <>
            {/* Sortable exam table */}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableHead
                      label={t('analytics.question')}
                      col="name"
                      active={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                    />
                    <SortableHead
                      label={t('analytics.avg_points')}
                      col="avgPoints"
                      active={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                    />
                    <SortableHead
                      label={t('analytics.avg_percent')}
                      col="avgPercent"
                      active={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                    />
                    <SortableHead
                      label={t('analytics.correct_percent')}
                      col="correctPercent"
                      active={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                    />
                    <SortableHead
                      label={t('analytics.n')}
                      col="n"
                      active={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                    />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedExamRows.map((row) => {
                    const avg = examAvg[row.id];
                    const corr = examCorrect[row.id];
                    const isOutlier = outlierRows.has(row.id);
                    return (
                      <TableRow
                        key={row.id}
                        className={isOutlier ? 'bg-destructive/10' : ''}
                      >
                        <TableCell>
                          <span className="flex items-center gap-1.5">
                            {row.name}
                            {isOutlier && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                                </TooltipTrigger>
                                <TooltipContent side="right">
                                  {t('analytics.outlier_tooltip')}
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </span>
                        </TableCell>
                        <TableCell>
                          {avg
                            ? `${avg.avgPoints.toFixed(2)} / ${avg.maxPoints}`
                            : '—'}
                        </TableCell>
                        <TableCell>
                          {avg ? `${(avg.avgPercent * 100).toFixed(1)}%` : '—'}
                        </TableCell>
                        <TableCell>
                          {corr
                            ? `${(corr.percent * 100).toFixed(1)}%`
                            : '—'}
                        </TableCell>
                        <TableCell>{avg?.n ?? 0}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Bar chart */}
            <ChartContainer config={examChartConfig} className="h-56">
              <BarChart
                data={examChartData}
                margin={{ top: 4, right: 8, bottom: 4, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v: number) => `${v}%`}
                  width={40}
                />
                <ChartTooltip
                  content={(props) => (
                    <BarTooltip
                      active={props.active}
                      payload={
                        props.payload as Array<{
                          payload: Record<string, unknown>;
                          value?: number | string;
                        }>
                      }
                      unit="%"
                    />
                  )}
                />
                <Bar
                  dataKey="avgPercent"
                  fill="var(--color-avgPercent)"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ChartContainer>

            {/* Calculation points correctness */}
            {calcRows.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">{t('analytics.calc_points')}</p>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('analytics.question')}</TableHead>
                        <TableHead>{t('analytics.correct_percent')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {calcRows.map((row) => {
                        const cr = calcRate[row.id];
                        return (
                          <TableRow key={row.id}>
                            <TableCell>{row.name}</TableCell>
                            <TableCell>
                              {cr
                                ? `${(cr.correctRate * 100).toFixed(1)}%`
                                : '—'}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </>
        ) : null)}

      {/* ── Standard mode (assignment with columns) ── */}
      {isStandard &&
        (hasStudents && isEmpty ? (
          <div>
            <p className="mb-2 text-sm font-medium">
              {t('analytics.raw_distribution')}
            </p>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('analytics.question')}</TableHead>
                    {students.map((s) => (
                      <TableHead key={s.id}>{s.studentName}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nonBonusRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.name}</TableCell>
                      {students.map((s) => {
                        const colId = s.selections[row.id];
                        const col = rubric.columns.find((c) => c.id === colId);
                        return (
                          <TableCell key={s.id}>{col?.name ?? '—'}</TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : !isEmpty ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('analytics.question')}</TableHead>
                  {rubric.columns.map((col) => (
                    <TableHead key={col.id}>{col.name}</TableHead>
                  ))}
                  <TableHead>{t('analytics.most_picked')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {nonBonusRows.map((row) => {
                  const dist = colDist[row.id];
                  const mostPickedName = dist?.mostPicked
                    ? rubric.columns.find((c) => c.id === dist.mostPicked)?.name
                    : null;
                  return (
                    <TableRow key={row.id}>
                      <TableCell>{row.name}</TableCell>
                      {rubric.columns.map((col) => (
                        <TableCell key={col.id}>
                          {dist?.counts[col.id] ?? 0}
                        </TableCell>
                      ))}
                      <TableCell>{mostPickedName ?? '—'}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : null)}

      {/* ── Mastery mode ── */}
      {isMastery &&
        (hasStudents && isEmpty ? (
          <div>
            <p className="mb-2 text-sm font-medium">
              {t('analytics.raw_distribution')}
            </p>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('analytics.question')}</TableHead>
                    {students.map((s) => (
                      <TableHead key={s.id}>{s.studentName}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nonBonusRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.name}</TableCell>
                      {students.map((s) => {
                        const reqs = s.metRequirements?.[row.id];
                        return (
                          <TableCell key={s.id}>
                            {reqs !== undefined ? reqs.length : '—'}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : !isEmpty ? (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('analytics.question')}</TableHead>
                    <TableHead>{t('analytics.mastered_percent')}</TableHead>
                    <TableHead>{t('analytics.n')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nonBonusRows.map((row) => {
                    const mr = masteryRate[row.id];
                    return (
                      <TableRow key={row.id}>
                        <TableCell>{row.name}</TableCell>
                        <TableCell>
                          {mr ? `${(mr.percent * 100).toFixed(1)}%` : '—'}
                        </TableCell>
                        <TableCell>{mr?.total ?? 0}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <ChartContainer config={masteryChartConfig} className="h-56">
              <BarChart
                data={masteryChartData}
                margin={{ top: 4, right: 8, bottom: 4, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v: number) => `${v}%`}
                  width={40}
                />
                <ChartTooltip
                  content={(props) => (
                    <BarTooltip
                      active={props.active}
                      payload={
                        props.payload as Array<{
                          payload: Record<string, unknown>;
                          value?: number | string;
                        }>
                      }
                      unit="%"
                    />
                  )}
                />
                <Bar
                  dataKey="masteredPercent"
                  fill="var(--color-masteredPercent)"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </>
        ) : null)}
    </div>
  );
});

QuestionAnalyticsPanel.displayName = 'QuestionAnalyticsPanel';

export { QuestionAnalyticsPanel };
