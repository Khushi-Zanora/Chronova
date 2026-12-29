import { useEffect, useState } from 'react';
import { Check, Flame, Loader2, Pencil, Plus, Repeat, Trash2, Trophy } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/common/EmptyState';
import { habitService } from '@/services/habitService';
import { cn, getErrorMessage } from '@/lib/utils';

const DAYS = [
  { value: 0, label: 'S' },
  { value: 1, label: 'M' },
  { value: 2, label: 'T' },
  { value: 3, label: 'W' },
  { value: 4, label: 'T' },
  { value: 5, label: 'F' },
  { value: 6, label: 'S' },
];

const COLOR_SWATCHES = ['#10B981', '#7C3AED', '#3B82F6', '#F59E0B', '#EC4899', '#14B8A6'];

const SELECT_CLS =
  'flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function HabitsPage() {
  const [data, setData] = useState({ habits: [], dateKeys: [], dailySummary: [], todayKey: '' });
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    frequency: 'daily',
    scheduleDays: [1, 2, 3, 4, 5],
    targetPerDay: '1',
    unit: 'times',
    reminderTime: '',
    color: '#10B981',
  });

  const loadHabits = async () => {
    setLoading(true);
    try {
      const res = await habitService.list(14);
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load habits'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHabits();
  }, []);

  const openModal = (habit = null) => {
    setEditingHabit(habit);
    setForm({
      title: habit?.title || '',
      description: habit?.description || '',
      frequency: habit?.frequency || 'daily',
      scheduleDays: habit?.scheduleDays || [1, 2, 3, 4, 5],
      targetPerDay: String(habit?.targetPerDay || 1),
      unit: habit?.unit || 'times',
      reminderTime: habit?.reminderTime || '',
      color: habit?.color || '#10B981',
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description,
        frequency: form.frequency,
        scheduleDays: form.frequency === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : form.scheduleDays,
        targetPerDay: Math.max(1, Number(form.targetPerDay) || 1),
        unit: form.unit || 'times',
        reminderTime: form.reminderTime || null,
        color: form.color,
      };
      if (editingHabit) {
        await habitService.update(editingHabit.id, payload);
        toast.success('Habit updated');
      } else {
        await habitService.create(payload);
        toast.success('Habit created');
      }
      setDialogOpen(false);
      await loadHabits();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDay = async (habitId, dateKey) => {
    try {
      const res = await habitService.toggle(habitId, { dateKey });
      toast.success(res.completed ? 'Habit checked in!' : 'Check-in removed');
      await loadHabits();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await habitService.remove(id);
      toast.success('Habit deleted');
      await loadHabits();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleScheduleDay = (day) => {
    setForm((prev) => ({
      ...prev,
      scheduleDays: prev.scheduleDays.includes(day)
        ? prev.scheduleDays.filter((d) => d !== day)
        : [...prev.scheduleDays, day].sort((a, b) => a - b),
    }));
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading habits...</div>;
  }

  const completedToday = data.habits.filter((h) => h.completedToday).length;
  const bestStreak = data.habits.reduce((max, h) => Math.max(max, h.longestStreak || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{data.habits.length} habits</Badge>
          <Badge variant="success">
            {completedToday} / {data.habits.length} done today
          </Badge>
          {bestStreak > 0 && (
            <Badge variant="warning" className="gap-1">
              <Trophy className="h-3 w-3" />
              Best streak: {bestStreak}d
            </Badge>
          )}
        </div>
        <Button size="sm" onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          New Habit
        </Button>
      </div>

      {data.habits.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No daily habits yet"
          description="Keep recurring routines separate from deadline tasks — track LeetCode, reading, study hours, or workouts with automatic streaks."
          action={
            <Button size="sm" onClick={() => openModal()}>
              <Plus className="h-4 w-4" />
              Create First Habit
            </Button>
          }
          className="py-16"
        />
      ) : (
        <>
          {/* 7-Day Habit Tracker Grid */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>7-Day Consistency Tracker</CardTitle>
              <CardDescription>Click any day square to toggle completion and update streaks automatically.</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="pb-3 font-medium">Habit</th>
                    <th className="pb-3 text-center font-medium">Streak</th>
                    {data.dateKeys.map((dk) => {
                      const d = new Date(`${dk}T00:00:00`);
                      const isToday = dk === data.todayKey;
                      return (
                        <th key={dk} className="pb-3 text-center font-medium">
                          <span className={cn('inline-flex flex-col items-center', isToday && 'text-primary font-semibold')}>
                            <span>{d.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                            <span className="text-[11px]">{d.getDate()}</span>
                          </span>
                        </th>
                      );
                    })}
                    <th className="pb-3 text-right font-medium">7d %</th>
                    <th className="pb-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.habits.map((habit) => {
                    const last7 = habit.history.slice(-7);
                    return (
                      <tr key={habit.id} className="text-sm">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: habit.color }}
                            />
                            <div>
                              <p className="font-medium text-foreground">{habit.title}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {habit.targetPerDay} {habit.unit} · {habit.frequency}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 text-center">
                          <span className="inline-flex items-center gap-1 rounded-md bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">
                            <Flame className="h-3 w-3" />
                            {habit.currentStreak}
                          </span>
                        </td>
                        {last7.map((cell) => (
                          <td key={cell.dateKey} className="py-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleDay(habit.id, cell.dateKey)}
                              title={cell.dateKey}
                              className={cn(
                                'mx-auto flex h-8 w-8 items-center justify-center rounded-lg border transition-all',
                                cell.completed
                                  ? 'border-transparent text-white shadow-sm'
                                  : cell.scheduled
                                    ? 'border-border bg-background hover:border-primary/50'
                                    : 'border-dashed border-border/50 bg-muted/20 opacity-50'
                              )}
                              style={cell.completed ? { backgroundColor: habit.color } : undefined}
                            >
                              {cell.completed && <Check className="h-4 w-4" />}
                            </button>
                          </td>
                        ))}
                        <td className="py-3 text-right text-xs font-semibold">
                          {habit.weeklyRate !== null ? `${habit.weeklyRate}%` : '—'}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openModal(habit)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 hover:text-destructive"
                              onClick={() => handleDelete(habit.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Daily Completion Rate Chart */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Weekly Habit Completion Rate</CardTitle>
              <CardDescription>Percentage of scheduled habits completed each day</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.dailySummary}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      unit="%"
                      width={40}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--popover))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '0.5rem',
                        fontSize: '12px',
                      }}
                      formatter={(val, _name, item) => [
                        `${val}% (${item.payload.completed}/${item.payload.scheduled})`,
                        'Completion',
                      ]}
                    />
                    <Bar dataKey="rate" fill="hsl(var(--success))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Habit Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingHabit ? 'Edit Habit' : 'Create Habit'}</DialogTitle>
            <DialogDescription>Configure schedule and daily target for consistent streaks.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Habit Title *</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Solve 2 LeetCode questions"
                required
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Frequency</Label>
                <select
                  className={SELECT_CLS}
                  value={form.frequency}
                  onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value }))}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="custom">Custom Days</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Target</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.targetPerDay}
                  onChange={(e) => setForm((p) => ({ ...p, targetPerDay: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Unit</Label>
                <Input
                  value={form.unit}
                  onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                  placeholder="mins, pages..."
                />
              </div>
            </div>
            {form.frequency !== 'daily' && (
              <div className="space-y-1.5">
                <Label>Scheduled Days</Label>
                <div className="flex gap-1.5">
                  {DAYS.map((d) => {
                    const active = form.scheduleDays.includes(d.value);
                    return (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => toggleScheduleDay(d.value)}
                        className={cn(
                          'h-8 w-8 rounded-lg border text-xs font-medium',
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border text-muted-foreground'
                        )}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Reminder Time</Label>
                <Input
                  type="time"
                  value={form.reminderTime}
                  onChange={(e) => setForm((p) => ({ ...p, reminderTime: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Color</Label>
                <div className="flex items-center gap-1.5 pt-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, color: swatch }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        form.color === swatch ? 'border-foreground scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingHabit ? 'Save' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
