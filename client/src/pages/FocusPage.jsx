import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Plus,
  Square,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/common/EmptyState';
import { focusService } from '@/services/focusService';
import { taskService } from '@/services/taskService';
import { categoryService } from '@/services/categoryService';
import { formatMinutes, getErrorMessage } from '@/lib/utils';

const SELECT_CLS =
  'flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function computeClientElapsed(session, nowMs) {
  if (!session) return 0;
  if (session.status === 'completed' || session.status === 'cancelled') {
    return session.durationSeconds || 0;
  }
  const startMs = new Date(session.startedAt).getTime();
  const endMs = session.status === 'paused' && session.pausedAt ? new Date(session.pausedAt).getTime() : nowMs;
  const pausedMs = session.totalPausedMs || 0;
  return Math.max(0, Math.floor((endMs - startMs - pausedMs) / 1000));
}

function formatHMS(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((v) => String(v).padStart(2, '0')).join(':');
}

function toLocalInput(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function FocusPage() {
  const [overview, setOverview] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(Date.now());

  // Start form
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [sessionLabel, setSessionLabel] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Post-session assignment modal
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignTaskId, setAssignTaskId] = useState('');
  const [assignCatId, setAssignCatId] = useState('');

  // Manual entry modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    taskId: '',
    categoryId: '',
    label: '',
    startedAt: toLocalInput(new Date(Date.now() - 3600000)),
    durationMinutes: '60',
    notes: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const [ov, taskList, catList] = await Promise.all([
        focusService.getOverview(),
        taskService.list({ status: 'all' }),
        categoryService.list(),
      ]);
      setOverview(ov);
      setTasks(taskList.filter((t) => t.status !== 'cancelled'));
      setCategories(catList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load focus timer'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Display ticker strictly reads timestamp difference
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const active = overview?.activeSession;
  const elapsedSeconds = computeClientElapsed(active, nowMs);

  const handleStart = async () => {
    setActionBusy(true);
    try {
      const session = await focusService.start({
        taskId: selectedTaskId || null,
        categoryId: selectedCategoryId || null,
        label: sessionLabel.trim(),
      });
      setOverview((prev) => ({ ...prev, activeSession: session }));
      setNowMs(Date.now());
      toast.success('Focus session started');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handlePause = async () => {
    if (!active) return;
    setActionBusy(true);
    try {
      const session = await focusService.pause(active.id);
      setOverview((prev) => ({ ...prev, activeSession: session }));
      toast.info('Session paused');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleResume = async () => {
    if (!active) return;
    setActionBusy(true);
    try {
      const session = await focusService.resume(active.id);
      setOverview((prev) => ({ ...prev, activeSession: session }));
      setNowMs(Date.now());
      toast.success('Session resumed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleFinish = async () => {
    if (!active) return;
    setActionBusy(true);
    try {
      const finished = await focusService.finish(active.id);
      toast.success(`Logged ${formatMinutes(Math.max(1, Math.round(finished.durationSeconds / 60)))}`);
      setSessionLabel('');
      await loadAll();
      if (finished.needsAssignment) {
        setAssignTarget(finished);
        setAssignTaskId('');
        setAssignCatId('');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!active) return;
    setActionBusy(true);
    try {
      await focusService.cancel(active.id);
      toast.info('Session discarded');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignTarget) return;
    try {
      await focusService.assign(assignTarget.id, {
        taskId: assignTaskId || null,
        categoryId: assignCatId || null,
      });
      toast.success('Session assigned');
      setAssignTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    try {
      await focusService.logManual({
        taskId: manualForm.taskId || null,
        categoryId: manualForm.categoryId || null,
        label: manualForm.label.trim(),
        notes: manualForm.notes,
        startedAt: new Date(manualForm.startedAt).toISOString(),
        durationMinutes: Number(manualForm.durationMinutes),
      });
      toast.success('Manual focus entry logged');
      setManualOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await focusService.remove(id);
      toast.success('Session removed');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading focus timer...</div>;
  }

  const today = overview?.today || {
    focusedMinutes: 0,
    targetMinutes: 480,
    remainingMinutes: 480,
    progressPercentage: 0,
    sessionCount: 0,
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Timer Card */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Focus Session</CardTitle>
              <CardDescription>
                Timestamp-synchronized with MongoDB — safe across browser refreshes.
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setManualOpen(true)}>
              <Plus className="h-4 w-4" />
              Log Manual Time
            </Button>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="flex flex-col items-center justify-center rounded-2xl border bg-muted/25 px-6 py-10 text-center">
              <Badge
                variant={
                  active?.status === 'running'
                    ? 'success'
                    : active?.status === 'paused'
                      ? 'warning'
                      : 'secondary'
                }
                className="mb-4"
              >
                {active?.status === 'running'
                  ? 'Active Session Running'
                  : active?.status === 'paused'
                    ? 'Paused'
                    : 'Ready to Focus'}
              </Badge>

              <p className="font-mono text-6xl font-bold tracking-wider text-foreground sm:text-7xl">
                {formatHMS(elapsedSeconds)}
              </p>

              {active && (
                <p className="mt-3 text-sm text-muted-foreground">
                  {active.taskId?.title
                    ? `Working on: ${active.taskId.title}`
                    : active.label || 'Unassigned focus session'}
                </p>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {!active ? (
                  <Button size="lg" onClick={handleStart} disabled={actionBusy} className="px-8">
                    <Play className="h-4 w-4" />
                    Start Focus
                  </Button>
                ) : (
                  <>
                    {active.status === 'running' ? (
                      <Button size="lg" variant="outline" onClick={handlePause} disabled={actionBusy}>
                        <Pause className="h-4 w-4" />
                        Pause
                      </Button>
                    ) : (
                      <Button size="lg" onClick={handleResume} disabled={actionBusy}>
                        <Play className="h-4 w-4" />
                        Resume
                      </Button>
                    )}
                    <Button size="lg" variant="default" onClick={handleFinish} disabled={actionBusy}>
                      <Square className="h-4 w-4" />
                      Finish & Save
                    </Button>
                    <Button size="lg" variant="ghost" onClick={handleCancel} disabled={actionBusy}>
                      <X className="h-4 w-4" />
                      Cancel
                    </Button>
                  </>
                )}
              </div>
            </div>

            {!active && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Link to Task (optional)</Label>
                  <select
                    className={SELECT_CLS}
                    value={selectedTaskId}
                    onChange={(e) => setSelectedTaskId(e.target.value)}
                  >
                    <option value="">Unassigned session</option>
                    {tasks
                      .filter((t) => t.status !== 'completed')
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Category (optional)</Label>
                  <select
                    className={SELECT_CLS}
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                  >
                    <option value="">Select later</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Session Label</Label>
                  <Input
                    placeholder="e.g. Deep work sprint"
                    value={sessionLabel}
                    onChange={(e) => setSessionLabel(e.target.value)}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Today's Progress */}
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s Focus</CardTitle>
            <CardDescription>Daily deep work target</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-xl border bg-muted/25 p-5 text-center">
              <p className="font-mono text-4xl font-bold text-foreground">
                {formatMinutes(today.focusedMinutes)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                of {formatMinutes(today.targetMinutes)} daily target
              </p>
              <Progress
                value={today.progressPercentage}
                className="mt-4 h-2.5"
                indicatorClassName={today.progressPercentage >= 100 ? 'bg-success' : 'bg-primary'}
              />
              <p className="mt-2 text-xs font-medium text-primary">
                {today.progressPercentage}% completed · {formatMinutes(today.remainingMinutes)} remaining
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                <span className="text-muted-foreground">Sessions today</span>
                <span className="font-semibold">{today.sessionCount}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                <span className="text-muted-foreground">Needs assignment</span>
                <span className="font-semibold">
                  {overview.recentSessions.filter((s) => s.needsAssignment).length}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Session History */}
      <Card>
        <CardHeader>
          <CardTitle>Session History</CardTitle>
          <CardDescription>Recent completed focus sessions synced with tasks and categories.</CardDescription>
        </CardHeader>
        <CardContent>
          {overview.recentSessions.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No focus sessions recorded yet"
              description="Start your first timer above or log manual focus time to track your daily hours."
            />
          ) : (
            <div className="divide-y">
              {overview.recentSessions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-foreground">
                        {s.taskId?.title || s.label || 'Unassigned Focus'}
                      </p>
                      {s.categoryId?.name && (
                        <span className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px]">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: s.categoryId.color }}
                          />
                          {s.categoryId.name}
                        </span>
                      )}
                      {s.isManual && <Badge variant="outline">Manual</Badge>}
                      {s.needsAssignment && <Badge variant="warning">Unassigned</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(s.startedAt), 'MMM d, yyyy · h:mm a')}
                      {s.notes ? ` · ${s.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="success" className="font-mono">
                      {formatMinutes(Math.max(1, Math.round((s.durationSeconds || 0) / 60)))}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title="Assign task or category"
                      onClick={() => {
                        setAssignTarget(s);
                        setAssignTaskId(s.taskId?._id || s.taskId?.id || '');
                        setAssignCatId(s.categoryId?._id || s.categoryId?.id || '');
                      }}
                    >
                      <Tag className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-destructive"
                      onClick={() => handleDeleteSession(s.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Assign Session Dialog */}
      <Dialog open={Boolean(assignTarget)} onOpenChange={(o) => !o && setAssignTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Focus Session</DialogTitle>
            <DialogDescription>
              Where should this{' '}
              {assignTarget ? formatMinutes(Math.max(1, Math.round(assignTarget.durationSeconds / 60))) : ''}{' '}
              session be counted?
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Task</Label>
              <select
                className={SELECT_CLS}
                value={assignTaskId}
                onChange={(e) => setAssignTaskId(e.target.value)}
              >
                <option value="">None</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <select
                className={SELECT_CLS}
                value={assignCatId}
                onChange={(e) => setAssignCatId(e.target.value)}
              >
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAssignTarget(null)}>
                Skip
              </Button>
              <Button type="submit">
                <CheckCircle2 className="h-4 w-4" />
                Save Assignment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual Time Entry Dialog */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Log Manual Focus Time</DialogTitle>
            <DialogDescription>Add past focus work with validation. Linked tasks update automatically.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Start Time *</Label>
                <Input
                  type="datetime-local"
                  value={manualForm.startedAt}
                  onChange={(e) => setManualForm((p) => ({ ...p, startedAt: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Duration (min) *</Label>
                <Input
                  type="number"
                  min="1"
                  max="1440"
                  value={manualForm.durationMinutes}
                  onChange={(e) => setManualForm((p) => ({ ...p, durationMinutes: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Task (optional)</Label>
              <select
                className={SELECT_CLS}
                value={manualForm.taskId}
                onChange={(e) => setManualForm((p) => ({ ...p, taskId: e.target.value }))}
              >
                <option value="">None</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Category (optional)</Label>
              <select
                className={SELECT_CLS}
                value={manualForm.categoryId}
                onChange={(e) => setManualForm((p) => ({ ...p, categoryId: e.target.value }))}
              >
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input
                placeholder="What did you accomplish?"
                value={manualForm.notes}
                onChange={(e) => setManualForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setManualOpen(false)}>Cancel</Button>
              <Button type="submit">Log Session</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
