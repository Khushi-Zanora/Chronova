import { useCallback, useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Kanban,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/common/EmptyState';
import { taskService } from '@/services/taskService';
import { categoryService } from '@/services/categoryService';
import { goalService } from '@/services/goalService';
import { projectService } from '@/services/projectService';
import { cn, formatCountdown, formatMinutes, getErrorMessage } from '@/lib/utils';

const PRIORITY_META = {
  urgent: { label: 'Urgent', variant: 'destructive' },
  high: { label: 'High', variant: 'warning' },
  medium: { label: 'Medium', variant: 'info' },
  low: { label: 'Low', variant: 'secondary' },
};

const TYPE_LABELS = {
  one_time: 'One-time',
  deadline: 'Deadline',
  recurring: 'Recurring',
  goal: 'Goal Task',
  project: 'Project Task',
};

const STATUS_COLUMNS = [
  { key: 'todo', label: 'To Do' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

const SELECT_CLS =
  'flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function toLocalDateTimeInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [goals, setGoals] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list');
  const [nowMs, setNowMs] = useState(Date.now());

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('deadline');

  // Create / Edit Dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [saving, setSaving] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    notes: '',
    taskType: 'deadline',
    priority: 'medium',
    status: 'todo',
    deadline: '',
    estimatedHours: '1',
    categoryId: '',
    goalId: '',
    projectId: '',
    dependencies: [],
    recurrenceEnabled: false,
    recurrenceFrequency: 'daily',
    reminderEnabled: false,
    reminderMinutesBefore: '60',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [taskList, catList, goalList, projList] = await Promise.all([
        taskService.list({
          status: statusFilter,
          priority: priorityFilter,
          categoryId: categoryFilter,
          search: search.trim() || undefined,
          sortBy,
        }),
        categoryService.list(),
        goalService.list(),
        projectService.list(),
      ]);
      setTasks(taskList);
      setCategories(catList);
      setGoals(goalList);
      setProjects(projList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load tasks'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, categoryFilter, search, sortBy]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const openCreateDialog = (presetStatus = 'todo') => {
    setEditingTask(null);
    setNewSubtaskTitle('');
    setForm({
      title: '',
      description: '',
      notes: '',
      taskType: 'deadline',
      priority: 'medium',
      status: presetStatus,
      deadline: '',
      estimatedHours: '1',
      categoryId: '',
      goalId: '',
      projectId: '',
      dependencies: [],
      recurrenceEnabled: false,
      recurrenceFrequency: 'daily',
      reminderEnabled: false,
      reminderMinutesBefore: '60',
    });
    setDialogOpen(true);
  };

  const openEditDialog = (task) => {
    setEditingTask(task);
    setNewSubtaskTitle('');
    setForm({
      title: task.title || '',
      description: task.description || '',
      notes: task.notes || '',
      taskType: task.taskType || 'one_time',
      priority: task.priority || 'medium',
      status: task.status || 'todo',
      deadline: toLocalDateTimeInput(task.deadline),
      estimatedHours: task.estimatedMinutes ? String(Number((task.estimatedMinutes / 60).toFixed(2))) : '0',
      categoryId: task.categoryId?.id || task.categoryId?._id || '',
      goalId: task.goalId?.id || task.goalId?._id || '',
      projectId: task.projectId?.id || task.projectId?._id || '',
      dependencies: (task.dependencies || []).map((d) => d.id || d._id || d),
      recurrenceEnabled: Boolean(task.recurrence?.enabled),
      recurrenceFrequency: task.recurrence?.frequency || 'daily',
      reminderEnabled: Boolean(task.reminder?.enabled),
      reminderMinutesBefore: String(task.reminder?.minutesBefore ?? 60),
    });
    setDialogOpen(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Task title is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description,
        notes: form.notes,
        taskType: form.taskType,
        priority: form.priority,
        status: form.status,
        deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
        estimatedMinutes: Math.max(0, Math.round((Number(form.estimatedHours) || 0) * 60)),
        categoryId: form.categoryId || null,
        goalId: form.goalId || null,
        projectId: form.projectId || null,
        dependencies: form.dependencies,
        recurrence: {
          enabled: form.recurrenceEnabled,
          frequency: form.recurrenceFrequency,
        },
        reminder: {
          enabled: form.reminderEnabled,
          minutesBefore: Math.max(0, Number(form.reminderMinutesBefore) || 60),
        },
      };

      if (editingTask) {
        const updated = await taskService.update(editingTask.id, payload);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        toast.success('Task updated');
      } else {
        const created = await taskService.create(payload);
        setTasks((prev) => [created, ...prev]);
        toast.success('Task created');
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleComplete = async (task) => {
    try {
      const updated =
        task.status === 'completed'
          ? await taskService.reopen(task.id)
          : await taskService.complete(task.id);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      toast.success(updated.status === 'completed' ? 'Task completed!' : 'Task reopened');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleMoveStatus = async (task, nextStatus) => {
    try {
      const updated = await taskService.update(task.id, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      toast.success(`Moved to ${STATUS_COLUMNS.find((c) => c.key === nextStatus)?.label}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await taskService.remove(deleteTarget.id);
      setTasks((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      toast.success('Task deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAddSubtask = async () => {
    if (!editingTask || !newSubtaskTitle.trim()) return;
    try {
      const updated = await taskService.addSubtask(editingTask.id, newSubtaskTitle.trim());
      setEditingTask(updated);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setNewSubtaskTitle('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleToggleSubtask = async (sub) => {
    if (!editingTask) return;
    try {
      const updated = await taskService.updateSubtask(editingTask.id, sub._id, {
        isCompleted: !sub.isCompleted,
      });
      setEditingTask(updated);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteSubtask = async (sub) => {
    if (!editingTask) return;
    try {
      const updated = await taskService.deleteSubtask(editingTask.id, sub._id);
      setEditingTask(updated);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const summary = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const overdue = tasks.filter(
      (t) => t.status !== 'completed' && t.deadline && new Date(t.deadline).getTime() < nowMs
    ).length;
    return { total, completed, overdue };
  }, [tasks, nowMs]);

  const availableDeps = useMemo(
    () => tasks.filter((t) => !editingTask || t.id !== editingTask.id),
    [tasks, editingTask]
  );

  const toggleDependency = (depId) => {
    setForm((prev) => ({
      ...prev,
      dependencies: prev.dependencies.includes(depId)
        ? prev.dependencies.filter((id) => id !== depId)
        : [...prev.dependencies, depId],
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{summary.total} shown</Badge>
          <Badge variant="success">{summary.completed} completed</Badge>
          {summary.overdue > 0 && (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="h-3 w-3" />
              {summary.overdue} overdue
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
            {[
              { id: 'list', icon: List, label: 'List' },
              { id: 'grid', icon: LayoutGrid, label: 'Grid' },
              { id: 'kanban', icon: Kanban, label: 'Kanban' },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewMode(v.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                    viewMode === v.id
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{v.label}</span>
                </button>
              );
            })}
          </div>
          <Button size="sm" onClick={() => openCreateDialog('todo')}>
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={SELECT_CLS}>
            <option value="all">All Statuses</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="overdue">Overdue</option>
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className={SELECT_CLS}>
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className={SELECT_CLS}>
            <option value="deadline">Sort: Nearest Deadline</option>
            <option value="priority">Sort: Highest Priority</option>
            <option value="category">Sort: Category</option>
            <option value="completion">Sort: Completion %</option>
            <option value="createdAt">Sort: Newest</option>
          </select>
        </CardContent>
      </Card>

      {/* Content */}
      {loading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">Loading tasks...</div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No tasks found"
          description="Create your first task with a deadline to activate live countdowns and productivity scoring."
          action={
            <Button size="sm" onClick={() => openCreateDialog('todo')}>
              <Plus className="h-4 w-4" />
              Create Task
            </Button>
          }
          className="py-16"
        />
      ) : viewMode === 'list' ? (
        <div className="space-y-2.5">
          {tasks.map((task) => {
            const p = PRIORITY_META[task.priority] || PRIORITY_META.medium;
            const cd = formatCountdown(task.deadline, nowMs);
            const isDone = task.status === 'completed';
            const cat = task.categoryId;
            return (
              <Card key={task.id} className={cn('hover:border-primary/30', isDone && 'opacity-70')}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(task)}
                      className="mt-0.5 text-muted-foreground hover:text-primary"
                      aria-label={isDone ? 'Reopen task' : 'Complete task'}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5 text-success" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={cn('truncate text-sm font-semibold', isDone && 'line-through text-muted-foreground')}>
                          {task.title}
                        </p>
                        <Badge variant={p.variant}>{p.label}</Badge>
                        {cat?.name && (
                          <span className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                            {cat.name}
                          </span>
                        )}
                        {task.subtasks?.length > 0 && (
                          <Badge variant="outline">
                            {task.subtasks.filter((s) => s.isCompleted).length}/{task.subtasks.length} subtasks
                          </Badge>
                        )}
                        {task.dependencies?.length > 0 && (
                          <Badge variant="outline" className="gap-1">
                            <Link2 className="h-3 w-3" />
                            {task.dependencies.length} dep
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span>{TYPE_LABELS[task.taskType] || 'Task'}</span>
                        {task.deadline && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(task.deadline), 'MMM d, h:mm a')}
                          </span>
                        )}
                        {task.estimatedMinutes > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Est: {formatMinutes(task.estimatedMinutes)}
                          </span>
                        )}
                        {task.projectId?.title && <span>Project: {task.projectId.title}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    {!isDone && task.deadline && (
                      <Badge variant={cd.overdue ? 'destructive' : cd.urgent ? 'warning' : 'secondary'}>
                        {cd.label}
                      </Badge>
                    )}
                    <div className="hidden w-20 sm:block">
                      <div className="flex justify-between text-[10px] text-muted-foreground mb-0.5">
                        <span>Progress</span>
                        <span>{task.completionPercentage}%</span>
                      </div>
                      <Progress value={task.completionPercentage} className="h-1.5" />
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(task)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget(task)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tasks.map((task) => {
            const p = PRIORITY_META[task.priority] || PRIORITY_META.medium;
            const cd = formatCountdown(task.deadline, nowMs);
            const isDone = task.status === 'completed';
            return (
              <Card key={task.id} className={cn('flex flex-col hover:border-primary/30', isDone && 'opacity-70')}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant={p.variant}>{p.label}</Badge>
                    {!isDone && task.deadline && (
                      <Badge variant={cd.overdue ? 'destructive' : cd.urgent ? 'warning' : 'secondary'}>
                        {cd.label}
                      </Badge>
                    )}
                  </div>
                  <CardTitle className={cn('mt-2 text-sm leading-snug', isDone && 'line-through text-muted-foreground')}>
                    {task.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col justify-between space-y-4">
                  {task.description && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">{task.description}</p>
                  )}
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                        <span>Completion</span>
                        <span>{task.completionPercentage}%</span>
                      </div>
                      <Progress value={task.completionPercentage} className="h-1.5" />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <Button variant="outline" size="sm" onClick={() => handleToggleComplete(task)}>
                        {isDone ? <RotateCcw className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        {isDone ? 'Reopen' : 'Complete'}
                      </Button>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(task)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 hover:text-destructive"
                          onClick={() => setDeleteTarget(task)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Kanban View */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.key);
            return (
              <div key={col.key} className="flex flex-col rounded-xl border bg-muted/20 p-3">
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold">{col.label}</h3>
                    <Badge variant="secondary">{colTasks.length}</Badge>
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openCreateDialog(col.key)}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
                      No tasks in {col.label}
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const p = PRIORITY_META[task.priority] || PRIORITY_META.medium;
                      const cd = formatCountdown(task.deadline, nowMs);
                      return (
                        <Card key={task.id} className="hover:border-primary/30">
                          <CardContent className="space-y-2.5 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <Badge variant={p.variant}>{p.label}</Badge>
                              {col.key !== 'completed' && task.deadline && (
                                <span
                                  className={cn(
                                    'text-[10px] font-medium',
                                    cd.overdue ? 'text-destructive' : cd.urgent ? 'text-warning' : 'text-muted-foreground'
                                  )}
                                >
                                  {cd.label}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => openEditDialog(task)}
                              className="text-left text-sm font-medium hover:text-primary"
                            >
                              {task.title}
                            </button>
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-[11px] text-muted-foreground">
                                {task.completionPercentage}%
                              </span>
                              <div className="flex gap-1">
                                {col.key === 'todo' && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => handleMoveStatus(task, 'in_progress')}
                                  >
                                    Start <ArrowRight className="h-3 w-3" />
                                  </Button>
                                )}
                                {col.key === 'in_progress' && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => handleToggleComplete(task)}
                                  >
                                    Done <CheckCircle2 className="h-3 w-3" />
                                  </Button>
                                )}
                                {col.key === 'completed' && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => handleToggleComplete(task)}
                                  >
                                    Reopen
                                  </Button>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTask ? 'Edit Task' : 'Create New Task'}</DialogTitle>
            <DialogDescription>
              Deadlines are stored as timestamps and power live countdowns automatically.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveTask} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Title *</Label>
              <Input
                id="task-title"
                placeholder="e.g. Build REST API authentication"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <select
                  className={SELECT_CLS}
                  value={form.priority}
                  onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <select
                  className={SELECT_CLS}
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Task Type</Label>
                <select
                  className={SELECT_CLS}
                  value={form.taskType}
                  onChange={(e) => setForm((p) => ({ ...p, taskType: e.target.value }))}
                >
                  {Object.entries(TYPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="task-deadline">Deadline</Label>
                <Input
                  id="task-deadline"
                  type="datetime-local"
                  value={form.deadline}
                  onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-est">Estimated Hours</Label>
                <Input
                  id="task-est"
                  type="number"
                  step="0.25"
                  min="0"
                  value={form.estimatedHours}
                  onChange={(e) => setForm((p) => ({ ...p, estimatedHours: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select
                  className={SELECT_CLS}
                  value={form.categoryId}
                  onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                >
                  <option value="">None</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Goal</Label>
                <select
                  className={SELECT_CLS}
                  value={form.goalId}
                  onChange={(e) => setForm((p) => ({ ...p, goalId: e.target.value }))}
                >
                  <option value="">None</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Project</Label>
                <select
                  className={SELECT_CLS}
                  value={form.projectId}
                  onChange={(e) => setForm((p) => ({ ...p, projectId: e.target.value }))}
                >
                  <option value="">None</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-desc">Description</Label>
              <textarea
                id="task-desc"
                rows={2}
                className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Context or deliverables..."
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-notes">Notes</Label>
              <textarea
                id="task-notes"
                rows={2}
                className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Links, references, implementation notes..."
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>

            {/* Recurrence & Reminder */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">Recurring Task</Label>
                  <Switch
                    checked={form.recurrenceEnabled}
                    onCheckedChange={(v) => setForm((p) => ({ ...p, recurrenceEnabled: v }))}
                  />
                </div>
                {form.recurrenceEnabled && (
                  <select
                    className={SELECT_CLS}
                    value={form.recurrenceFrequency}
                    onChange={(e) => setForm((p) => ({ ...p, recurrenceFrequency: e.target.value }))}
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                )}
              </div>
              <div className="space-y-2 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">Deadline Reminder</Label>
                  <Switch
                    checked={form.reminderEnabled}
                    onCheckedChange={(v) => setForm((p) => ({ ...p, reminderEnabled: v }))}
                  />
                </div>
                {form.reminderEnabled && (
                  <Input
                    type="number"
                    min="5"
                    placeholder="Minutes before"
                    value={form.reminderMinutesBefore}
                    onChange={(e) => setForm((p) => ({ ...p, reminderMinutesBefore: e.target.value }))}
                  />
                )}
              </div>
            </div>

            {/* Dependencies */}
            {availableDeps.length > 0 && (
              <div className="space-y-2 rounded-lg border p-3">
                <Label className="text-xs font-semibold">Prerequisite Tasks (Dependencies)</Label>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {availableDeps.map((dep) => {
                    const selected = form.dependencies.includes(dep.id);
                    return (
                      <button
                        key={dep.id}
                        type="button"
                        onClick={() => toggleDependency(dep.id)}
                        className={cn(
                          'rounded-md border px-2 py-1 text-xs transition-colors',
                          selected
                            ? 'border-primary bg-primary/15 text-primary'
                            : 'border-border text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {dep.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Subtasks when editing */}
            {editingTask && (
              <div className="space-y-2.5 rounded-lg border p-3">
                <Label className="text-xs font-semibold">
                  Subtasks ({editingTask.subtasks?.filter((s) => s.isCompleted).length || 0}/
                  {editingTask.subtasks?.length || 0})
                </Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add a subtask..."
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSubtask();
                      }
                    }}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddSubtask}>
                    Add
                  </Button>
                </div>
                {editingTask.subtasks?.length > 0 && (
                  <ul className="space-y-1.5">
                    {editingTask.subtasks.map((sub) => (
                      <li key={sub._id} className="flex items-center justify-between gap-2 text-sm">
                        <button
                          type="button"
                          onClick={() => handleToggleSubtask(sub)}
                          className="flex items-center gap-2 text-left"
                        >
                          {sub.isCompleted ? (
                            <CheckCircle2 className="h-4 w-4 text-success" />
                          ) : (
                            <Circle className="h-4 w-4 text-muted-foreground" />
                          )}
                          <span className={sub.isCompleted ? 'line-through text-muted-foreground' : ''}>
                            {sub.title}
                          </span>
                        </button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 hover:text-destructive"
                          onClick={() => handleDeleteSubtask(sub)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingTask ? 'Save Changes' : 'Create Task'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete task?</DialogTitle>
            <DialogDescription>
              This will permanently remove &ldquo;{deleteTarget?.title}&rdquo; and unlink it from any goals, projects, or dependencies.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
