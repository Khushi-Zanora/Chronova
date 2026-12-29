import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';
import { authService } from '@/services/authService';
import { categoryService } from '@/services/categoryService';
import { formatMinutes, getErrorMessage } from '@/lib/utils';

const DAYS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
];

const COLOR_SWATCHES = ['#7C3AED', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#EF4444', '#14B8A6'];

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  timezone: z.string().trim().min(1, 'Timezone is required'),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Include a letter')
      .regex(/[0-9]/, 'Include a number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function SettingsPage() {
  const { user, setUser, clearSession } = useAuthStore();
  const { theme, setTheme } = useThemeStore();

  const [dailyTarget, setDailyTarget] = useState(user?.preferences?.dailyFocusTargetMinutes || 480);
  const [workDays, setWorkDays] = useState(user?.preferences?.workDays || [1, 2, 3, 4, 5]);
  const [widgets, setWidgets] = useState(user?.preferences?.dashboardWidgets || {});
  const [notifications, setNotifications] = useState(user?.preferences?.notifications || {});
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [categories, setCategories] = useState([]);
  const [catLoading, setCatLoading] = useState(true);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#7C3AED');
  const [creatingCat, setCreatingCat] = useState(false);

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      timezone: user?.timezone || 'UTC',
    },
  });

  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    categoryService
      .list()
      .then(setCategories)
      .catch((err) => toast.error(getErrorMessage(err, 'Failed to load categories')))
      .finally(() => setCatLoading(false));
  }, []);

  const handleSaveProfile = async (values) => {
    try {
      const { user: updated } = await authService.updateProfile(values);
      setUser(updated);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleChangePassword = async (values) => {
    try {
      const res = await authService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success(res.message || 'Password updated. Please sign in again.');
      passwordForm.reset();
      clearSession();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSavePreferences = async () => {
    if (workDays.length === 0) {
      toast.error('Select at least one working day');
      return;
    }
    setSavingPrefs(true);
    try {
      const { user: updated } = await authService.updatePreferences({
        theme,
        dailyFocusTargetMinutes: Number(dailyTarget),
        workDays,
        dashboardWidgets: widgets,
        notifications,
      });
      setUser(updated);
      toast.success('Preferences saved');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPrefs(false);
    }
  };

  const toggleWorkDay = (day) => {
    setWorkDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleThemePick = async (nextTheme) => {
    setTheme(nextTheme);
    try {
      const { user: updated } = await authService.updatePreferences({ theme: nextTheme });
      setUser(updated);
    } catch {
      // local preference already applied
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    setCreatingCat(true);
    try {
      const created = await categoryService.create({ name: trimmed, color: newCatColor, icon: 'folder' });
      setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setNewCatName('');
      toast.success('Category added');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCreatingCat(false);
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await categoryService.remove(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      toast.success('Category deleted');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Tabs defaultValue="profile" className="space-y-6">
      <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
        <TabsTrigger value="profile">Profile</TabsTrigger>
        <TabsTrigger value="preferences">Workspace & Targets</TabsTrigger>
        <TabsTrigger value="categories">Categories</TabsTrigger>
        <TabsTrigger value="security">Security</TabsTrigger>
      </TabsList>

      {/* Profile Tab */}
      <TabsContent value="profile">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
            <CardDescription>Manage your personal identity and local timezone.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={profileForm.handleSubmit(handleSaveProfile)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="prof-email">Email</Label>
                <Input id="prof-email" value={user?.email || ''} disabled />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-name">Full Name</Label>
                <Input id="prof-name" {...profileForm.register('name')} />
                {profileForm.formState.errors.name && (
                  <p className="text-xs text-destructive">{profileForm.formState.errors.name.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-tz">Timezone</Label>
                <Input id="prof-tz" placeholder="e.g. Asia/Kolkata or UTC" {...profileForm.register('timezone')} />
                {profileForm.formState.errors.timezone && (
                  <p className="text-xs text-destructive">{profileForm.formState.errors.timezone.message}</p>
                )}
              </div>
              <Button type="submit" disabled={profileForm.formState.isSubmitting}>
                {profileForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Workspace & Targets Tab */}
      <TabsContent value="preferences" className="space-y-6">
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Choose how CHRONOVA looks on this device and across sessions.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {['dark', 'light', 'system'].map((opt) => (
              <Button
                key={opt}
                type="button"
                variant={theme === opt ? 'default' : 'outline'}
                onClick={() => handleThemePick(opt)}
                className="capitalize"
              >
                {opt}
              </Button>
            ))}
          </CardContent>
        </Card>

        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle>Daily Targets & Working Days</CardTitle>
            <CardDescription>
              Rest days are excluded from productivity score penalties when no commitments are planned.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="daily-target">Daily Focus Target</Label>
                <Badge variant="default">{formatMinutes(dailyTarget)}</Badge>
              </div>
              <Input
                id="daily-target"
                type="number"
                min={15}
                max={960}
                step={15}
                value={dailyTarget}
                onChange={(e) => setDailyTarget(e.target.value)}
                className="max-w-[200px]"
              />
            </div>

            <div className="space-y-2">
              <Label>Configured Work Days</Label>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((day) => {
                  const active = workDays.includes(day.value);
                  return (
                    <Button
                      key={day.value}
                      type="button"
                      size="sm"
                      variant={active ? 'default' : 'outline'}
                      onClick={() => toggleWorkDay(day.value)}
                    >
                      {day.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <Label className="text-sm font-semibold">Dashboard Widgets</Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  ['overviewCards', 'Overview KPI Cards'],
                  ['productivityScore', 'Productivity Score'],
                  ['focusAnalytics', '7-Day Focus Chart'],
                  ['todaysFocus', "Today's Focus Panel"],
                  ['countdownCenter', 'Countdown Center'],
                  ['goalProgress', 'Goal Progress'],
                  ['rewardOverview', 'Reward Overview'],
                ].map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                    <span className="text-sm">{label}</span>
                    <Switch
                      checked={widgets[key] !== false}
                      onCheckedChange={(checked) => setWidgets((prev) => ({ ...prev, [key]: checked }))}
                    />
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <Label className="text-sm font-semibold">Notification Preferences</Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  ['inApp', 'In-App Notifications'],
                  ['deadlineReminders', 'Deadline Reminders'],
                  ['habitReminders', 'Daily Habit Reminders'],
                  ['focusReminders', 'Focus Session Reminders'],
                  ['weeklySummary', 'Weekly Summary'],
                ].map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                    <span className="text-sm">{label}</span>
                    <Switch
                      checked={notifications[key] !== false}
                      onCheckedChange={(checked) =>
                        setNotifications((prev) => ({ ...prev, [key]: checked }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            <Button onClick={handleSavePreferences} disabled={savingPrefs}>
              {savingPrefs && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Preferences
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Categories Tab */}
      <TabsContent value="categories">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Categories</CardTitle>
            <CardDescription>Organize tasks, goals, habits, and focus sessions by category.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleCreateCategory} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="cat-name">New Category</Label>
                <Input
                  id="cat-name"
                  placeholder="e.g. DSA Practice"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Color</Label>
                <div className="flex items-center gap-1.5 py-1.5">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setNewCatColor(swatch)}
                      className={`h-6 w-6 rounded-full border-2 transition-transform ${
                        newCatColor === swatch ? 'scale-110 border-foreground' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: swatch }}
                      aria-label={`Select color ${swatch}`}
                    />
                  ))}
                </div>
              </div>
              <Button type="submit" disabled={creatingCat || !newCatName.trim()}>
                {creatingCat ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add
              </Button>
            </form>

            <Separator />

            {catLoading ? (
              <p className="text-sm text-muted-foreground">Loading categories...</p>
            ) : (
              <ul className="space-y-2">
                {categories.map((cat) => (
                  <li
                    key={cat.id}
                    className="flex items-center justify-between rounded-lg border px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-sm font-medium">{cat.name}</span>
                      {cat.isDefault && <Badge variant="secondary">Default</Badge>}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeleteCategory(cat.id)}
                      aria-label={`Delete ${cat.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Security Tab */}
      <TabsContent value="security">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>
              Updating your password revokes all active refresh sessions across devices.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={passwordForm.handleSubmit(handleChangePassword)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="curr-pw">Current Password</Label>
                <Input id="curr-pw" type="password" {...passwordForm.register('currentPassword')} />
                {passwordForm.formState.errors.currentPassword && (
                  <p className="text-xs text-destructive">
                    {passwordForm.formState.errors.currentPassword.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-pw">New Password</Label>
                <Input id="new-pw" type="password" {...passwordForm.register('newPassword')} />
                {passwordForm.formState.errors.newPassword && (
                  <p className="text-xs text-destructive">
                    {passwordForm.formState.errors.newPassword.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conf-pw">Confirm New Password</Label>
                <Input id="conf-pw" type="password" {...passwordForm.register('confirmPassword')} />
                {passwordForm.formState.errors.confirmPassword && (
                  <p className="text-xs text-destructive">
                    {passwordForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>
              <Button type="submit" disabled={passwordForm.formState.isSubmitting}>
                {passwordForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
