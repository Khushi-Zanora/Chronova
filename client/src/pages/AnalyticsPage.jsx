import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Clock,
  Download,
  Flame,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { EmptyState } from '@/components/common/EmptyState';
import { analyticsService } from '@/services/analyticsService';
import { formatMinutes, getErrorMessage } from '@/lib/utils';

const RANGE_OPTIONS = [
  { id: '7d', label: '7 Days' },
  { id: '14d', label: '14 Days' },
  { id: '30d', label: '30 Days' },
  { id: '90d', label: '90 Days' },
];

export function AnalyticsPage() {
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsService.getOverview({ range });
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load analytics'));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExport = async (type) => {
    setExporting(type);
    try {
      await analyticsService.downloadCsv(type);
      toast.success(`Exported ${type} CSV`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Export failed'));
    } finally {
      setExporting('');
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading analytics...</div>;
  }

  const { summary, charts } = data;

  return (
    <div className="space-y-6">
      {/* Range & CSV Export Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 self-start">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                range === opt.id
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Export CSV:</span>
          {['tasks', 'focus', 'habits', 'goals'].map((type) => (
            <Button
              key={type}
              variant="outline"
              size="sm"
              className="h-8 capitalize text-xs"
              disabled={exporting === type}
              onClick={() => handleExport(type)}
            >
              <Download className="h-3.5 w-3.5" />
              {type}
            </Button>
          ))}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Total Focus Time</p>
                <p className="mt-1 text-2xl font-bold">{formatMinutes(summary.totalFocusMinutes)}</p>
                {summary.focusChangePct !== null ? (
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium">
                    {summary.focusChangePct >= 0 ? (
                      <TrendingUp className="h-3 w-3 text-success" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-destructive" />
                    )}
                    <span className={summary.focusChangePct >= 0 ? 'text-success' : 'text-destructive'}>
                      {summary.focusChangePct >= 0 ? '+' : ''}
                      {summary.focusChangePct}% vs prev period
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-muted-foreground">No prior period data</p>
                )}
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <Clock className="h-4 w-4" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Daily Average</p>
                <p className="mt-1 text-2xl font-bold">{formatMinutes(summary.avgDailyMinutes)}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Across {data.range.days} days
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-info/12 text-info">
                <BarChart3 className="h-4 w-4" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Highest Focus Day</p>
                <p className="mt-1 text-2xl font-bold">
                  {summary.highestDay ? formatMinutes(summary.highestDay.minutes) : '—'}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {summary.highestDay?.label || 'No focus sessions yet'}
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-warning/15 text-warning">
                <Flame className="h-4 w-4" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Deadline Adherence</p>
                <p className="mt-1 text-2xl font-bold">
                  {summary.deadlineAdherencePct !== null ? `${summary.deadlineAdherencePct}%` : '—'}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {summary.deadlineTotal > 0
                    ? `${summary.deadlineOnTime} / ${summary.deadlineTotal} on time`
                    : 'No deadlines in range'}
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-success/12 text-success">
                <Target className="h-4 w-4" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Focus Time Bar Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Focus Hours Over Time</CardTitle>
          <CardDescription>Daily recorded focus sessions in the selected range</CardDescription>
        </CardHeader>
        <CardContent>
          {summary.totalFocusMinutes === 0 ? (
            <EmptyState
              icon={Clock}
              title="No focus data in this range"
              description="Use the Focus Timer or log manual hours to populate time analytics."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.dailyFocus}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                    unit="h"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '0.5rem',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [`${val}h`, 'Focus']}
                  />
                  <Bar dataKey="hours" fill="hsl(var(--primary))" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Distribution Donut Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {[
          { title: 'Tasks by Status', desc: 'Completed vs active backlog', rows: charts.tasksByStatus },
          { title: 'Tasks by Priority', desc: 'Distribution of workload urgency', rows: charts.tasksByPriority },
          { title: 'Tasks by Category', desc: 'Allocation across life areas', rows: charts.tasksByCategory },
        ].map((chart) => (
          <Card key={chart.title}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{chart.title}</CardTitle>
              <CardDescription className="text-xs">{chart.desc}</CardDescription>
            </CardHeader>
            <CardContent>
              {chart.rows.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">No tasks yet</div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chart.rows}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={3}
                      >
                        {chart.rows.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--popover))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '0.5rem',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Focus by Category + Habit Consistency + Project Progress */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Time Allocation by Category</CardTitle>
            <CardDescription>Where your focus hours actually went</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {charts.focusByCategory.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">No focus sessions recorded yet</p>
            ) : (
              charts.focusByCategory.map((row) => {
                const pct =
                  summary.totalFocusMinutes > 0
                    ? Math.round((row.minutes / summary.totalFocusMinutes) * 100)
                    : 0;
                return (
                  <div key={row.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: row.color }} />
                        {row.name}
                      </span>
                      <span className="text-muted-foreground">
                        {formatMinutes(row.minutes)} ({pct}%)
                      </span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Habit Consistency</CardTitle>
            <CardDescription>Completion rate across the selected period</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {charts.habitConsistency.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">No habits created yet</p>
            ) : (
              charts.habitConsistency.map((h) => (
                <div key={h.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{h.name}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="warning" className="text-[10px]">
                        {h.currentStreak}d streak
                      </Badge>
                      <span className="text-muted-foreground">{h.rate}%</span>
                    </div>
                  </div>
                  <Progress value={h.rate} className="h-2" />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
