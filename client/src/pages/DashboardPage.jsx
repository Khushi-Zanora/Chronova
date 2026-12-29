import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  FolderKanban,
  Gauge,
  Hourglass,
  ListTodo,
  RefreshCw,
  Settings2,
  Target,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { dashboardService } from '@/services/dashboardService';
import { useAuthStore } from '@/stores/authStore';
import { formatCountdown, formatMinutes, getErrorMessage } from '@/lib/utils';

const SCORE_COMPONENT_LABELS = {
  tasks: 'Task Completion',
  focus: 'Focus Target',
  habits: 'Habit Consistency',
  deadlines: 'Deadline Adherence',
};

function StatCard({ label, value, hint, icon: Icon, accentClass = 'text-primary bg-primary/10' }) {
  return (
    <Card className="hover:border-primary/30">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{value}</p>
            {hint && <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>}
          </div>
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accentClass}`}>
            <Icon className="h-[18px] w-[18px]" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const widgets = user?.preferences?.dashboardWidgets || {
    overviewCards: true,
    countdownCenter: true,
    todaysFocus: true,
    productivityScore: true,
    focusAnalytics: true,
    goalProgress: true,
    rewardOverview: true,
  };

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [countdownSort, setCountdownSort] = useState('deadline');

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await dashboardService.getOverview();
      setData(overview);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard overview'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // Refresh dynamic deadline countdown labels every 30s (display only)
  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Couldn't load your dashboard"
        description={error}
        action={
          <Button size="sm" onClick={loadDashboard}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        }
        className="py-16"
      />
    );
  }

  const { meta, overview, focus, productivity, upcomingDeadlines, activeGoals, rewards } = data;
  const firstName = user?.name?.split(' ')[0] || 'there';
  const greetingHour = new Date().getHours();
  const greeting =
    greetingHour < 12 ? 'Good morning' : greetingHour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {greeting}, {firstName}
            </h2>
            {meta.isRestDay ? (
              <Badge variant="info">Rest Day</Badge>
            ) : (
              <Badge variant="success">Work Day</Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {format(new Date(), 'EEEE, MMMM d, yyyy')} · Daily target:{' '}
            {formatMinutes(overview.dailyFocusTargetMinutes)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/settings')}>
            <Settings2 className="h-4 w-4" />
            Customize
          </Button>
          <Button size="sm" onClick={() => navigate('/focus')}>
            <Timer className="h-4 w-4" />
            Start Focus
          </Button>
        </div>
      </div>

      {/* 8 Overview Cards */}
      {widgets.overviewCards !== false && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Tasks"
            value={overview.totalTasks}
            hint={overview.totalTasks === 0 ? 'Create tasks to track progress' : 'Across all active lists'}
            icon={ListTodo}
            accentClass="bg-primary/12 text-primary"
          />
          <StatCard
            label="Completed Tasks"
            value={overview.completedTasks}
            hint={`${overview.weeklyCompletedTasks} completed this week`}
            icon={CheckCircle2}
            accentClass="bg-success/12 text-success"
          />
          <StatCard
            label="Pending Tasks"
            value={overview.pendingTasks}
            hint={overview.pendingTasks === 0 ? 'Clear backlog' : 'In queue or in progress'}
            icon={Hourglass}
            accentClass="bg-info/12 text-info"
          />
          <StatCard
            label="Overdue Tasks"
            value={overview.overdueTasks}
            hint={overview.overdueTasks === 0 ? 'On track with deadlines' : 'Requires attention'}
            icon={AlertTriangle}
            accentClass={
              overview.overdueTasks > 0
                ? 'bg-destructive/15 text-destructive'
                : 'bg-muted text-muted-foreground'
            }
          />
          <StatCard
            label="Active Projects"
            value={overview.activeProjects}
            hint="Ongoing project workspaces"
            icon={FolderKanban}
            accentClass="bg-blue-500/12 text-blue-500"
          />
          <StatCard
            label="Goals in Progress"
            value={overview.goalsInProgress}
            hint="Long-term targets tracked"
            icon={Target}
            accentClass="bg-violet-500/12 text-violet-500"
          />
          <StatCard
            label="Today's Focus"
            value={formatMinutes(overview.todayFocusMinutes)}
            hint={`of ${formatMinutes(overview.dailyFocusTargetMinutes)} target`}
            icon={Clock}
            accentClass="bg-emerald-500/12 text-emerald-500"
          />
          <StatCard
            label="Productivity Score"
            value={overview.weeklyProductivityScore !== null ? `${overview.weeklyProductivityScore}` : '—'}
            hint={
              overview.weeklyProductivityScore !== null
                ? 'Weighted out of 100'
                : meta.isRestDay
                  ? 'Rest day — no penalty'
                  : 'Waiting for activity'
            }
            icon={Gauge}
            accentClass="bg-warning/15 text-warning"
          />
        </div>
      )}

      {/* Primary Row: Productivity Score + Today's Focus */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {widgets.productivityScore !== false && (
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
              <div>
                <CardTitle>Productivity Score</CardTitle>
                <CardDescription>
                  Weighted fairly across your active commitments (rest days excluded)
                </CardDescription>
              </div>
              <Badge variant={productivity.score !== null && productivity.score >= 70 ? 'success' : 'secondary'}>
                {productivity.score !== null ? `${productivity.score} / 100` : 'No data yet'}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(productivity.components).map(([key, comp]) => (
                  <div key={key} className="rounded-lg border bg-muted/20 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{SCORE_COMPONENT_LABELS[key]}</span>
                      <span className="text-muted-foreground">{comp.weight}%</span>
                    </div>
                    <p className="mt-1.5 text-lg font-bold text-foreground">
                      {comp.percentage !== null ? `${comp.percentage}%` : '—'}
                    </p>
                    <Progress value={comp.percentage ?? 0} className="mt-2 h-1.5" />
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      {comp.active
                        ? key === 'focus'
                          ? `${formatMinutes(comp.completed)} / ${formatMinutes(comp.total)}`
                          : `${comp.completed} / ${comp.total}`
                        : 'No commitment today'}
                    </p>
                  </div>
                ))}
              </div>

              {widgets.focusAnalytics !== false && (
                <div className="pt-1">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Last 7 Days Focus Time
                    </p>
                    <span className="text-xs text-muted-foreground">
                      Total: {formatMinutes(overview.weeklyFocusTotalMinutes)}
                    </span>
                  </div>
                  {overview.weeklyFocusTotalMinutes > 0 ? (
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={focus.weeklySeries}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                            width={32}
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
                          <Bar dataKey="hours" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <EmptyState
                      icon={Clock}
                      title="No focus sessions logged this week"
                      description="Your real daily focus bars will populate here as soon as you record focus sessions."
                      className="py-6"
                    />
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {widgets.todaysFocus !== false && (
          <Card className={widgets.productivityScore === false ? 'lg:col-span-3' : ''}>
            <CardHeader className="pb-3">
              <CardTitle>Today&apos;s Focus</CardTitle>
              <CardDescription>Daily deep work progress</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-xl border bg-muted/30 p-4 text-center">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Focused Today
                </p>
                <p className="mt-2 font-mono text-4xl font-bold tracking-tight text-foreground">
                  {formatMinutes(focus.todayMinutes)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Target: {formatMinutes(focus.targetMinutes)} · Remaining:{' '}
                  {formatMinutes(focus.remainingMinutes)}
                </p>
                <Progress
                  value={focus.progressPercentage}
                  className="mt-4 h-2.5"
                  indicatorClassName={
                    focus.progressPercentage >= 100
                      ? 'bg-success'
                      : 'bg-gradient-to-r from-violet-500 to-blue-500'
                  }
                />
                <p className="mt-1.5 text-xs font-medium text-primary">
                  {focus.progressPercentage}% of daily target
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <span className="text-muted-foreground">Completed sessions</span>
                  <span className="font-semibold text-foreground">{focus.sessionCount}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <span className="text-muted-foreground">Active timer</span>
                  <Badge variant={focus.activeSession ? 'success' : 'secondary'}>
                    {focus.activeSession ? focus.activeSession.status : 'Idle'}
                  </Badge>
                </div>
              </div>

              <Button className="w-full" onClick={() => navigate('/focus')}>
                <Timer className="h-4 w-4" />
                Open Focus Timer
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Secondary Row: Countdown Center + Goals + Rewards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {widgets.countdownCenter !== false && (
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
              <div>
                <CardTitle>Countdown Center</CardTitle>
                <CardDescription>Live upcoming deadlines</CardDescription>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Sort countdowns"
                  value={countdownSort}
                  onChange={(e) => setCountdownSort(e.target.value)}
                  className="h-7 rounded-md border border-input bg-background px-2 text-[11px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="deadline">Deadline</option>
                  <option value="priority">Priority</option>
                  <option value="category">Category</option>
                  <option value="completion">Completion</option>
                </select>
                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => navigate('/tasks')}>
                  All
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {upcomingDeadlines.length === 0 ? (
                <EmptyState
                  icon={Hourglass}
                  title="No upcoming deadlines"
                  description="Tasks with deadline timestamps will display live countdowns here."
                />
              ) : (
                <ul className="space-y-2.5">
                  {[...upcomingDeadlines]
                    .sort((a, b) => {
                      const rank = { urgent: 4, high: 3, medium: 2, low: 1 };
                      if (countdownSort === 'priority') return (rank[b.priority] || 0) - (rank[a.priority] || 0);
                      if (countdownSort === 'category') return (a.category?.name || 'zzz').localeCompare(b.category?.name || 'zzz');
                      if (countdownSort === 'completion') return (b.completionPercentage || 0) - (a.completionPercentage || 0);
                      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
                    })
                    .map((task) => {
                      const cd = formatCountdown(task.deadline, nowMs);
                      return (
                        <li
                          key={task.id}
                          className="flex items-center justify-between gap-3 rounded-lg border p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{task.title}</p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {format(new Date(task.deadline), 'MMM d, h:mm a')}
                              {task.category?.name ? ` · ${task.category.name}` : ''}
                              {` · ${task.completionPercentage}%`}
                            </p>
                          </div>
                          <Badge variant={cd.overdue ? 'destructive' : cd.urgent ? 'warning' : 'secondary'}>
                            {cd.label}
                          </Badge>
                        </li>
                      );
                    })}
                </ul>
              )}
            </CardContent>
          </Card>
        )}

        {widgets.goalProgress !== false && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle>Goal Progress</CardTitle>
                <CardDescription>Long-term milestones</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/goals')}>
                Manage
              </Button>
            </CardHeader>
            <CardContent>
              {activeGoals.length === 0 ? (
                <EmptyState
                  icon={Target}
                  title="No active goals yet"
                  description="Track multi-week goals and project milestones right here."
                />
              ) : (
                <div className="space-y-3">
                  {activeGoals.map((goal) => (
                    <div key={goal.id} className="space-y-1.5 rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium">{goal.title}</p>
                        <span className="text-xs font-semibold text-primary">
                          {goal.completionPercentage}%
                        </span>
                      </div>
                      <Progress value={goal.completionPercentage} className="h-1.5" />
                      <p className="text-[11px] text-muted-foreground">
                        {goal.milestonesCompleted} / {goal.milestonesTotal} milestones completed
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {widgets.rewardOverview !== false && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle>Chronova Rewards</CardTitle>
                <CardDescription>XP, coins & consistency</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/rewards')}>
                Shop
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border bg-muted/25 p-2.5 text-center">
                  <Zap className="mx-auto h-4 w-4 text-primary" />
                  <p className="mt-1 text-base font-bold">{rewards.xp}</p>
                  <p className="text-[10px] text-muted-foreground">XP</p>
                </div>
                <div className="rounded-lg border bg-muted/25 p-2.5 text-center">
                  <Coins className="mx-auto h-4 w-4 text-warning" />
                  <p className="mt-1 text-base font-bold">{rewards.coins}</p>
                  <p className="text-[10px] text-muted-foreground">Coins</p>
                </div>
                <div className="rounded-lg border bg-muted/25 p-2.5 text-center">
                  <Flame className="mx-auto h-4 w-4 text-orange-500" />
                  <p className="mt-1 text-base font-bold">{rewards.currentStreak}d</p>
                  <p className="text-[10px] text-muted-foreground">Streak</p>
                </div>
              </div>

              <div className="space-y-1.5 rounded-lg border p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">
                    Level {rewards.levelInfo.level} · {rewards.levelInfo.title}
                  </span>
                  <span className="text-muted-foreground">{rewards.levelInfo.progressPercentage}%</span>
                </div>
                <Progress value={rewards.levelInfo.progressPercentage} className="h-2" />
                <p className="text-[11px] text-muted-foreground">
                  {rewards.levelInfo.xpForNextLevel
                    ? `${rewards.levelInfo.xpIntoLevel} / ${rewards.levelInfo.xpForNextLevel} XP to next level`
                    : 'Maximum tier reached'}
                </p>
              </div>

              {rewards.recentAchievements.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                  <Award className="h-4 w-4 shrink-0 text-primary" />
                  <span>Complete tasks and streaks to unlock achievement badges.</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {rewards.recentAchievements.map((ach) => (
                    <div key={ach.id} className="flex items-center gap-2 text-xs">
                      <Trophy className="h-3.5 w-3.5 text-warning" />
                      <span className="truncate font-medium">{ach.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
