import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/common/EmptyState';
import { assistantService } from '@/services/assistantService';
import { formatMinutes, getErrorMessage } from '@/lib/utils';

const PLAN_TYPES = [
  { id: 'daily_schedule', label: 'Generate Daily Schedule' },
  { id: 'overload_resolution', label: 'Resolve Overload' },
  { id: 'weekly_plan', label: 'Generate Weekly Plan' },
  { id: 'deadline_risk', label: 'Deadline Risk Analysis' },
  { id: 'prioritization', label: 'Prioritize Tasks' },
  { id: 'weekly_summary', label: 'Weekly Summary' },
];

export function AssistantPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [planType, setPlanType] = useState('overload_resolution');
  const [notes, setNotes] = useState('');
  const [generating, setGenerating] = useState(false);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await assistantService.getStatus();
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load assistant status'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await assistantService.generate({ type: planType, notes });
      toast.success('Proposed plan generated — review before applying.');
      setNotes('');
      await loadStatus();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to generate AI plan'));
    } finally {
      setGenerating(false);
    }
  };

  const handleApply = async (rec) => {
    const changes = (rec.suggestedPlan?.proposedChanges || [])
      .filter((c) => c.taskId)
      .map((c) => ({
        taskId: c.taskId,
        deadline: c.deadline || undefined,
        priority: c.priority || undefined,
      }));
    try {
      await assistantService.apply(rec.id, changes);
      toast.success('Approved changes applied');
      await loadStatus();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleReject = async (recId) => {
    try {
      await assistantService.reject(recId);
      toast.info('Recommendation rejected — no tasks changed');
      await loadStatus();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading productivity context...</div>;
  }

  const { ai, context, recommendations } = data;
  const loadPct =
    context.availableDailyMinutes > 0
      ? Math.min(100, Math.round((context.scheduledTodayMinutes / context.availableDailyMinutes) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Honest Setup Banner when no external AI key is configured */}
      {!ai.configured && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-foreground">External AI Provider Not Configured</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                CHRONOVA never fabricates AI responses. To enable server-side AI schedule generation, add{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">AI_API_KEY</code>{' '}
                (and optionally{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">AI_PROVIDER</code>,{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">AI_MODEL</code>,{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">AI_BASE_URL</code>) to{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">server/.env</code> and restart the backend. Your live workload &amp; overload analysis below works immediately using real database data.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Live Deterministic Workload Analyzer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Live Workload &amp; Overload Check</CardTitle>
                <CardDescription>
                  Real algorithmic analysis of your today&apos;s tasks vs daily working target
                </CardDescription>
              </div>
              <Badge variant={context.isOverloaded ? 'destructive' : 'success'}>
                {context.isOverloaded
                  ? `Overloaded by ${formatMinutes(context.overloadMinutes)}`
                  : 'Balanced'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 rounded-xl border bg-muted/20 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">
                  Scheduled Today: {formatMinutes(context.scheduledTodayMinutes)}
                </span>
                <span className="text-muted-foreground">
                  Available: {formatMinutes(context.availableDailyMinutes)}
                </span>
              </div>
              <Progress
                value={loadPct}
                className="h-2.5"
                indicatorClassName={context.isOverloaded ? 'bg-destructive' : 'bg-success'}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border p-3 text-center">
                <p className="text-xl font-bold">{context.counts.overdueTasks}</p>
                <p className="text-[11px] text-muted-foreground">Overdue</p>
              </div>
              <div className="rounded-lg border p-3 text-center">
                <p className="text-xl font-bold">{context.counts.dueTodayTasks}</p>
                <p className="text-[11px] text-muted-foreground">Due Today</p>
              </div>
              <div className="rounded-lg border p-3 text-center">
                <p className="text-xl font-bold">{context.counts.remainingHabitsToday}</p>
                <p className="text-[11px] text-muted-foreground">Habits Left</p>
              </div>
              <div className="rounded-lg border p-3 text-center">
                <p className="text-xl font-bold">{formatMinutes(context.counts.weekFocusMinutes)}</p>
                <p className="text-[11px] text-muted-foreground">7d Focus</p>
              </div>
            </div>

            {context.overdue.length > 0 && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Overdue Tasks Requiring Attention
                </p>
                <ul className="space-y-1.5">
                  {context.overdue.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium">{t.title}</span>
                      <span className="text-muted-foreground shrink-0 ml-2">
                        {t.estimatedMinutes ? formatMinutes(t.estimatedMinutes) : 'No est.'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Generate AI Plan Panel */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                AI Planner
              </CardTitle>
              <Badge variant={ai.configured ? 'success' : 'secondary'}>
                {ai.configured ? ai.model : 'Not Connected'}
              </Badge>
            </div>
            <CardDescription>
              Proposed plans always require explicit approval before changing any task.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Plan Type</Label>
              <select
                value={planType}
                onChange={(e) => setPlanType(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {PLAN_TYPES.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>Additional Context (optional)</Label>
              <textarea
                rows={3}
                placeholder="e.g. Prioritize my project demo and keep LeetCode habit intact."
                className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <Button className="w-full" disabled={!ai.configured || generating} onClick={handleGenerate}>
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {ai.configured ? 'Generate Proposed Plan' : 'Configure AI_API_KEY First'}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Proposed Plan History */}
      <Card>
        <CardHeader>
          <CardTitle>Proposed Plans &amp; History</CardTitle>
          <CardDescription>Review, apply, or reject recommendations. Nothing mutates silently.</CardDescription>
        </CardHeader>
        <CardContent>
          {recommendations.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No AI recommendations yet"
              description={
                ai.configured
                  ? 'Generate your first schedule or overload-resolution plan above.'
                  : 'Once AI_API_KEY is configured in server/.env, proposed schedules will appear here for review.'
              }
            />
          ) : (
            <div className="space-y-4">
              {recommendations.map((rec) => (
                <div key={rec.id} className="space-y-3 rounded-xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold capitalize">
                        {rec.type.replace(/_/g, ' ')}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(rec.createdAt), 'MMM d, yyyy · h:mm a')} · {rec.provider}/{rec.model}
                      </p>
                    </div>
                    <Badge
                      variant={
                        rec.status === 'applied'
                          ? 'success'
                          : rec.status === 'rejected'
                            ? 'destructive'
                            : 'info'
                      }
                      className="capitalize"
                    >
                      {rec.status}
                    </Badge>
                  </div>

                  {rec.suggestedPlan?.summary && (
                    <p className="text-sm text-foreground">{rec.suggestedPlan.summary}</p>
                  )}
                  {rec.rationale && (
                    <p className="text-xs text-muted-foreground">{rec.rationale}</p>
                  )}

                  {rec.suggestedPlan?.schedule?.length > 0 && (
                    <div className="space-y-1.5 rounded-lg bg-muted/25 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Suggested Schedule
                      </p>
                      {rec.suggestedPlan.schedule.map((block, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-3 w-3 text-primary" />
                            <span className="font-medium">{block.timeBlock}:</span> {block.task}
                          </span>
                          <span className="text-muted-foreground">{block.minutes}m</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {(rec.status === 'proposed' || rec.status === 'edited') && (
                    <div className="flex gap-2 pt-1">
                      <Button size="sm" onClick={() => handleApply(rec)}>
                        <Check className="h-3.5 w-3.5" />
                        Apply Approved Changes
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleReject(rec.id)}>
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  )}
                  {rec.status === 'applied' && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Applied on {rec.appliedAt ? format(new Date(rec.appliedAt), 'MMM d, h:mm a') : 'record'}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
