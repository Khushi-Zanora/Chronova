import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  CheckCircle2,
  Circle,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { goalService } from '@/services/goalService';
import { projectService } from '@/services/projectService';
import { categoryService } from '@/services/categoryService';
import { formatMinutes, getErrorMessage } from '@/lib/utils';

const SELECT_CLS =
  'flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const COLOR_SWATCHES = ['#3B82F6', '#7C3AED', '#10B981', '#F59E0B', '#EC4899', '#EF4444'];

const GOAL_STATUS_VARIANT = {
  not_started: 'secondary',
  in_progress: 'info',
  completed: 'success',
  paused: 'warning',
  archived: 'outline',
};

export function GoalsPage() {
  const [goals, setGoals] = useState([]);
  const [projects, setProjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Goal Dialog
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalForm, setGoalForm] = useState({
    title: '',
    description: '',
    targetDate: '',
    status: 'in_progress',
    categoryId: '',
    estimatedHours: '0',
  });
  const [savingGoal, setSavingGoal] = useState(false);
  const [milestoneInputs, setMilestoneInputs] = useState({});

  // Project Dialog
  const [projDialogOpen, setProjDialogOpen] = useState(false);
  const [editingProj, setEditingProj] = useState(null);
  const [projForm, setProjForm] = useState({
    title: '',
    description: '',
    targetDate: '',
    status: 'active',
    color: '#3B82F6',
    goalId: '',
    categoryId: '',
  });
  const [savingProj, setSavingProj] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [g, p, c] = await Promise.all([
        goalService.list(),
        projectService.list(),
        categoryService.list(),
      ]);
      setGoals(g);
      setProjects(p);
      setCategories(c);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load goals and projects'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openGoalModal = (goal = null) => {
    setEditingGoal(goal);
    setGoalForm({
      title: goal?.title || '',
      description: goal?.description || '',
      targetDate: goal?.targetDate ? goal.targetDate.slice(0, 10) : '',
      status: goal?.status || 'in_progress',
      categoryId: goal?.category?.id || '',
      estimatedHours: goal?.estimatedMinutes ? String(Number((goal.estimatedMinutes / 60).toFixed(1))) : '0',
    });
    setGoalDialogOpen(true);
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    if (!goalForm.title.trim()) return;
    setSavingGoal(true);
    try {
      const payload = {
        title: goalForm.title.trim(),
        description: goalForm.description,
        targetDate: goalForm.targetDate ? new Date(`${goalForm.targetDate}T23:59:59`).toISOString() : null,
        status: goalForm.status,
        categoryId: goalForm.categoryId || null,
        estimatedMinutes: Math.max(0, Math.round((Number(goalForm.estimatedHours) || 0) * 60)),
      };
      if (editingGoal) {
        await goalService.update(editingGoal.id, payload);
        toast.success('Goal updated');
      } else {
        await goalService.create(payload);
        toast.success('Goal created');
      }
      setGoalDialogOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingGoal(false);
    }
  };

  const handleDeleteGoal = async (id) => {
    try {
      await goalService.remove(id);
      setGoals((prev) => prev.filter((g) => g.id !== id));
      toast.success('Goal deleted');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAddMilestone = async (goalId) => {
    const title = (milestoneInputs[goalId] || '').trim();
    if (!title) return;
    try {
      await goalService.addMilestone(goalId, { title });
      setMilestoneInputs((prev) => ({ ...prev, [goalId]: '' }));
      await loadAll();
      toast.success('Milestone added');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleToggleMilestone = async (goalId, ms) => {
    try {
      await goalService.updateMilestone(goalId, ms._id, { isCompleted: !ms.isCompleted });
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteMilestone = async (goalId, msId) => {
    try {
      await goalService.deleteMilestone(goalId, msId);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openProjectModal = (proj = null) => {
    setEditingProj(proj);
    setProjForm({
      title: proj?.title || '',
      description: proj?.description || '',
      targetDate: proj?.targetDate ? proj.targetDate.slice(0, 10) : '',
      status: proj?.status || 'active',
      color: proj?.color || '#3B82F6',
      goalId: proj?.goalId?._id || proj?.goalId?.id || '',
      categoryId: proj?.categoryId?._id || proj?.categoryId?.id || '',
    });
    setProjDialogOpen(true);
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!projForm.title.trim()) return;
    setSavingProj(true);
    try {
      const payload = {
        title: projForm.title.trim(),
        description: projForm.description,
        targetDate: projForm.targetDate ? new Date(`${projForm.targetDate}T23:59:59`).toISOString() : null,
        status: projForm.status,
        color: projForm.color,
        goalId: projForm.goalId || null,
        categoryId: projForm.categoryId || null,
      };
      if (editingProj) {
        await projectService.update(editingProj.id, payload);
        toast.success('Project updated');
      } else {
        await projectService.create(payload);
        toast.success('Project created');
      }
      setProjDialogOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingProj(false);
    }
  };

  const handleDeleteProject = async (id) => {
    try {
      await projectService.remove(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      toast.success('Project deleted');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading goals and projects...</div>;
  }

  return (
    <Tabs defaultValue="goals" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <TabsList>
          <TabsTrigger value="goals" className="gap-1.5">
            <Target className="h-3.5 w-3.5" />
            Goals ({goals.length})
          </TabsTrigger>
          <TabsTrigger value="projects" className="gap-1.5">
            <FolderKanban className="h-3.5 w-3.5" />
            Projects ({projects.length})
          </TabsTrigger>
        </TabsList>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => openProjectModal()}>
            <Plus className="h-4 w-4" />
            New Project
          </Button>
          <Button size="sm" onClick={() => openGoalModal()}>
            <Plus className="h-4 w-4" />
            New Goal
          </Button>
        </div>
      </div>

      {/* Goals Tab */}
      <TabsContent value="goals" className="mt-0">
        {goals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No long-term goals yet"
            description="Create a goal like 'Learn MERN stack in 60 days' and track progress via milestones and linked tasks."
            action={
              <Button size="sm" onClick={() => openGoalModal()}>
                <Plus className="h-4 w-4" />
                Create First Goal
              </Button>
            }
            className="py-16"
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {goals.map((goal) => (
              <Card key={goal.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={GOAL_STATUS_VARIANT[goal.status] || 'secondary'}>
                          {goal.status.replace('_', ' ')}
                        </Badge>
                        {goal.category && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: goal.category.color }}
                            />
                            {goal.category.name}
                          </span>
                        )}
                      </div>
                      <CardTitle className="text-base">{goal.title}</CardTitle>
                      {goal.description && <CardDescription>{goal.description}</CardDescription>}
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openGoalModal(goal)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 hover:text-destructive"
                        onClick={() => handleDeleteGoal(goal.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        Progress ({goal.taskStats?.completed || 0}/{goal.taskStats?.total || 0} linked tasks)
                      </span>
                      <span className="font-semibold text-primary">{goal.completionPercentage}%</span>
                    </div>
                    <Progress value={goal.completionPercentage} className="h-2" />
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-1">
                      {goal.targetDate && (
                        <span>Target: {format(new Date(goal.targetDate), 'MMM d, yyyy')}</span>
                      )}
                      {goal.estimatedMinutes > 0 && (
                        <span>Est: {formatMinutes(goal.estimatedMinutes)}</span>
                      )}
                      <span>Invested: {formatMinutes(goal.actualMinutes || 0)}</span>
                    </div>
                  </div>

                  {/* Milestones */}
                  <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                    <p className="text-xs font-semibold text-foreground">
                      Milestones ({(goal.milestones || []).filter((m) => m.isCompleted).length}/
                      {(goal.milestones || []).length})
                    </p>
                    {(goal.milestones || []).length > 0 && (
                      <ul className="space-y-1.5">
                        {goal.milestones.map((ms) => (
                          <li key={ms._id} className="flex items-center justify-between gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => handleToggleMilestone(goal.id, ms)}
                              className="flex items-center gap-2 text-left"
                            >
                              {ms.isCompleted ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                              ) : (
                                <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                              )}
                              <span className={ms.isCompleted ? 'line-through text-muted-foreground' : ''}>
                                {ms.title}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMilestone(goal.id, ms._id)}
                              className="text-muted-foreground hover:text-destructive"
                              aria-label="Delete milestone"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex gap-2 pt-1">
                      <Input
                        placeholder="Add milestone..."
                        className="h-8 text-xs"
                        value={milestoneInputs[goal.id] || ''}
                        onChange={(e) =>
                          setMilestoneInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddMilestone(goal.id);
                          }
                        }}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 text-xs"
                        onClick={() => handleAddMilestone(goal.id)}
                      >
                        Add
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </TabsContent>

      {/* Projects Tab */}
      <TabsContent value="projects" className="mt-0">
        {projects.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description="Group related tasks inside projects to automatically track workload and completion percentage."
            action={
              <Button size="sm" onClick={() => openProjectModal()}>
                <Plus className="h-4 w-4" />
                Create First Project
              </Button>
            }
            className="py-16"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((proj) => (
              <Card key={proj.id} className="overflow-hidden">
                <div className="h-1.5 w-full" style={{ backgroundColor: proj.color || '#3B82F6' }} />
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <Badge variant={proj.status === 'completed' ? 'success' : 'secondary'}>
                        {proj.status.replace('_', ' ')}
                      </Badge>
                      <CardTitle className="text-base">{proj.title}</CardTitle>
                      {proj.goalId?.title && (
                        <p className="text-xs text-primary">Goal: {proj.goalId.title}</p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openProjectModal(proj)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 hover:text-destructive"
                        onClick={() => handleDeleteProject(proj.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {proj.description && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">{proj.description}</p>
                  )}
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-muted-foreground">
                        {proj.taskStats?.completed || 0}/{proj.taskStats?.total || 0} tasks done
                      </span>
                      <span className="font-semibold">{proj.completionPercentage}%</span>
                    </div>
                    <Progress value={proj.completionPercentage} className="h-2" />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {proj.targetDate
                        ? `Due ${format(new Date(proj.targetDate), 'MMM d, yyyy')}`
                        : 'No target date'}
                    </span>
                    <span>{formatMinutes(proj.actualMinutes || 0)} logged</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </TabsContent>

      {/* Goal Modal */}
      <Dialog open={goalDialogOpen} onOpenChange={setGoalDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingGoal ? 'Edit Goal' : 'Create Goal'}</DialogTitle>
            <DialogDescription>Progress updates automatically from linked tasks and milestones.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveGoal} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input
                value={goalForm.title}
                onChange={(e) => setGoalForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Master MERN Stack in 60 days"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <textarea
                rows={2}
                className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={goalForm.description}
                onChange={(e) => setGoalForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Target Date</Label>
                <Input
                  type="date"
                  value={goalForm.targetDate}
                  onChange={(e) => setGoalForm((p) => ({ ...p, targetDate: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Estimated Hours</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  value={goalForm.estimatedHours}
                  onChange={(e) => setGoalForm((p) => ({ ...p, estimatedHours: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <select
                  className={SELECT_CLS}
                  value={goalForm.status}
                  onChange={(e) => setGoalForm((p) => ({ ...p, status: e.target.value }))}
                >
                  <option value="not_started">Not Started</option>
                  <option value="in_progress">In Progress</option>
                  <option value="paused">Paused</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select
                  className={SELECT_CLS}
                  value={goalForm.categoryId}
                  onChange={(e) => setGoalForm((p) => ({ ...p, categoryId: e.target.value }))}
                >
                  <option value="">None</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGoalDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={savingGoal}>
                {savingGoal && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingGoal ? 'Save' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Project Modal */}
      <Dialog open={projDialogOpen} onOpenChange={setProjDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingProj ? 'Edit Project' : 'Create Project'}</DialogTitle>
            <DialogDescription>Link tasks to track completion percentage and time invested.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProject} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input
                value={projForm.title}
                onChange={(e) => setProjForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Portfolio SaaS App"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <textarea
                rows={2}
                className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={projForm.description}
                onChange={(e) => setProjForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Linked Goal</Label>
                <select
                  className={SELECT_CLS}
                  value={projForm.goalId}
                  onChange={(e) => setProjForm((p) => ({ ...p, goalId: e.target.value }))}
                >
                  <option value="">None</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>{g.title}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <select
                  className={SELECT_CLS}
                  value={projForm.status}
                  onChange={(e) => setProjForm((p) => ({ ...p, status: e.target.value }))}
                >
                  <option value="planning">Planning</option>
                  <option value="active">Active</option>
                  <option value="on_hold">On Hold</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Target Date</Label>
                <Input
                  type="date"
                  value={projForm.targetDate}
                  onChange={(e) => setProjForm((p) => ({ ...p, targetDate: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Accent Color</Label>
                <div className="flex items-center gap-1.5 pt-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setProjForm((p) => ({ ...p, color: swatch }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        projForm.color === swatch ? 'border-foreground scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProjDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={savingProj}>
                {savingProj && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingProj ? 'Save' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}
