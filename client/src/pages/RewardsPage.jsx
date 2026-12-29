import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  Award,
  Coins,
  Flame,
  Gift,
  History,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  Trophy,
  Zap,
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
import { rewardService } from '@/services/rewardService';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { getErrorMessage } from '@/lib/utils';

export function RewardsPage() {
  const setUser = useAuthStore((s) => s.setUser);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({ name: '', description: '', coinCost: '50' });
  const [savingItem, setSavingItem] = useState(false);
  const [redeemingId, setRedeemingId] = useState(null);

  const [rates, setRates] = useState({
    normalTaskXp: 10,
    highPriorityTaskXp: 20,
    dailyHabitXp: 15,
    weeklyGoalCoins: 100,
    monthlyGoalCoins: 300,
    sevenDayStreakCoins: 50,
  });
  const [savingRates, setSavingRates] = useState(false);

  const loadRewards = async () => {
    setLoading(true);
    try {
      const ov = await rewardService.getOverview();
      setData(ov);
      setRates(ov.rewardRates);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load rewards'));
    } finally {
      setLoading(false);
    }
  };

  const syncUser = async () => {
    try {
      const { user } = await authService.me();
      setUser(user);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadRewards();
  }, []);

  const openItemModal = (item = null) => {
    setEditingItem(item);
    setItemForm({
      name: item?.name || '',
      description: item?.description || '',
      coinCost: String(item?.coinCost || 50),
    });
    setItemDialogOpen(true);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!itemForm.name.trim()) return;
    setSavingItem(true);
    try {
      const payload = {
        name: itemForm.name.trim(),
        description: itemForm.description,
        coinCost: Math.max(1, Number(itemForm.coinCost) || 1),
      };
      if (editingItem) {
        await rewardService.updateItem(editingItem.id, payload);
        toast.success('Reward updated');
      } else {
        await rewardService.createItem(payload);
        toast.success('Custom reward added to shop');
      }
      setItemDialogOpen(false);
      await loadRewards();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async (id) => {
    try {
      await rewardService.deleteItem(id);
      toast.success('Reward removed');
      await loadRewards();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRedeem = async (item) => {
    setRedeemingId(item.id);
    try {
      await rewardService.redeemItem(item.id);
      toast.success(`Enjoy your reward: ${item.name}!`);
      await Promise.all([loadRewards(), syncUser()]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRedeemingId(null);
    }
  };

  const handleSaveRates = async (e) => {
    e.preventDefault();
    setSavingRates(true);
    try {
      const payload = Object.fromEntries(
        Object.entries(rates).map(([k, v]) => [k, Math.max(0, Number(v) || 0)])
      );
      await rewardService.updateRates(payload);
      toast.success('Reward point rates updated');
      await loadRewards();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingRates(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading Chronova Rewards...</div>;
  }

  const { summary, achievements, shopItems, transactions } = data;

  return (
    <div className="space-y-6">
      {/* Summary Header Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total XP</p>
              <p className="mt-1 text-2xl font-bold">{summary.xp}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Level {summary.levelInfo.level} · {summary.levelInfo.title}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Zap className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Available Coins</p>
              <p className="mt-1 text-2xl font-bold text-warning">{summary.coins}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">Spendable in your shop</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-warning">
              <Coins className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Habit Streak</p>
              <p className="mt-1 text-2xl font-bold">{summary.currentStreak}d</p>
              <p className="mt-1 text-[11px] text-muted-foreground">Best: {summary.longestStreak} days</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-500">
              <Flame className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Achievements</p>
              <p className="mt-1 text-2xl font-bold">
                {summary.achievementsUnlocked} / {summary.achievementsTotal}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">Badges unlocked</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/15 text-success">
              <Trophy className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Level Progress */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-foreground">
              Level {summary.levelInfo.level}: {summary.levelInfo.title}
            </span>
            <span className="text-muted-foreground">
              {summary.levelInfo.xpForNextLevel
                ? `${summary.levelInfo.xpIntoLevel} / ${summary.levelInfo.xpForNextLevel} XP to next level`
                : 'Maximum level achieved'}
            </span>
          </div>
          <Progress value={summary.levelInfo.progressPercentage} className="h-2.5" />
        </CardContent>
      </Card>

      {/* Main Tabs */}
      <Tabs defaultValue="shop" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
            <TabsTrigger value="shop" className="gap-1.5">
              <Gift className="h-3.5 w-3.5" />
              Reward Shop
            </TabsTrigger>
            <TabsTrigger value="achievements" className="gap-1.5">
              <Award className="h-3.5 w-3.5" />
              Achievements
            </TabsTrigger>
            <TabsTrigger value="ledger" className="gap-1.5">
              <History className="h-3.5 w-3.5" />
              Point Ledger
            </TabsTrigger>
            <TabsTrigger value="rates" className="gap-1.5">
              <Settings2 className="h-3.5 w-3.5" />
              Point Rates
            </TabsTrigger>
          </TabsList>
          <Button size="sm" onClick={() => openItemModal()}>
            <Plus className="h-4 w-4" />
            Add Personal Reward
          </Button>
        </div>

        {/* Reward Shop */}
        <TabsContent value="shop">
          {shopItems.length === 0 ? (
            <EmptyState
              icon={Gift}
              title="Your personal reward shop is empty"
              description="Add rewards that motivate you — favorite coffee, an hour of gaming, movie night, or a guilt-free day off."
              action={
                <Button size="sm" onClick={() => openItemModal()}>
                  <Plus className="h-4 w-4" />
                  Create First Reward
                </Button>
              }
              className="py-16"
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shopItems.map((item) => {
                const canAfford = summary.coins >= item.coinCost;
                return (
                  <Card key={item.id} className="flex flex-col justify-between">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-warning">
                          <Gift className="h-5 w-5" />
                        </div>
                        <Badge variant="warning" className="gap-1 font-mono text-xs">
                          <Coins className="h-3 w-3" />
                          {item.coinCost}
                        </Badge>
                      </div>
                      <CardTitle className="mt-3 text-base">{item.name}</CardTitle>
                      {item.description && <CardDescription>{item.description}</CardDescription>}
                    </CardHeader>
                    <CardContent className="flex items-center justify-between gap-2 pt-0">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          disabled={!canAfford || redeemingId === item.id}
                          onClick={() => handleRedeem(item)}
                        >
                          {redeemingId === item.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          {canAfford ? 'Redeem' : 'Need more coins'}
                        </Button>
                        {item.redemptionCount > 0 && (
                          <span className="text-[11px] text-muted-foreground">
                            Redeemed {item.redemptionCount}×
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openItemModal(item)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 hover:text-destructive"
                          onClick={() => handleDeleteItem(item.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Achievements */}
        <TabsContent value="achievements">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {achievements.map((ach) => (
              <Card
                key={ach.id}
                className={ach.unlocked ? 'border-success/40 bg-success/5' : 'opacity-75'}
              >
                <CardContent className="flex items-start gap-3.5 p-4">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      ach.unlocked ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {ach.unlocked ? <Trophy className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{ach.title}</p>
                      <Badge variant={ach.unlocked ? 'success' : 'outline'}>
                        {ach.unlocked ? 'Unlocked' : 'Locked'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{ach.description}</p>
                    <div className="flex items-center gap-2 pt-1 text-[11px] font-medium">
                      {ach.xpBonus > 0 && <span className="text-primary">+{ach.xpBonus} XP</span>}
                      {ach.coinBonus > 0 && <span className="text-warning">+{ach.coinBonus} Coins</span>}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Point Ledger */}
        <TabsContent value="ledger">
          <Card>
            <CardHeader>
              <CardTitle>Reward Transaction Ledger</CardTitle>
              <CardDescription>Immutable audit history of all earned and spent XP & Coins.</CardDescription>
            </CardHeader>
            <CardContent>
              {transactions.length === 0 ? (
                <EmptyState
                  icon={History}
                  title="No transactions yet"
                  description="Complete tasks, habits, or goals to start earning XP and Coins."
                />
              ) : (
                <div className="divide-y">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{tx.reason}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(tx.createdAt), 'MMM d, yyyy · h:mm a')} · Balance after:{' '}
                          {tx.balanceAfter} {tx.currency.toUpperCase()}
                        </p>
                      </div>
                      <Badge variant={tx.amount > 0 ? 'success' : 'destructive'} className="font-mono shrink-0">
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount} {tx.currency.toUpperCase()}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Configurable Rates */}
        <TabsContent value="rates">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle>Configurable Reward Rates</CardTitle>
              <CardDescription>Adjust how many XP and Coins each milestone awards.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveRates} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    ['normalTaskXp', 'Normal Task (XP)'],
                    ['highPriorityTaskXp', 'High Priority Task (XP)'],
                    ['dailyHabitXp', 'Daily Habit (XP)'],
                    ['weeklyGoalCoins', 'Goal Completion (Coins)'],
                    ['monthlyGoalCoins', 'Monthly Challenge (Coins)'],
                    ['sevenDayStreakCoins', '7-Day Streak Bonus (Coins)'],
                  ].map(([key, label]) => (
                    <div key={key} className="space-y-1.5">
                      <Label>{label}</Label>
                      <Input
                        type="number"
                        min="0"
                        value={rates[key] ?? 0}
                        onChange={(e) => setRates((p) => ({ ...p, [key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
                <Button type="submit" disabled={savingRates}>
                  {savingRates && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Reward Rates
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add/Edit Shop Item Modal */}
      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Edit Personal Reward' : 'Add Personal Reward'}</DialogTitle>
            <DialogDescription>Set a fair coin cost to celebrate your consistency.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveItem} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Reward Name *</Label>
              <Input
                value={itemForm.name}
                onChange={(e) => setItemForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. 1 hour of gaming"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={itemForm.description}
                onChange={(e) => setItemForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Optional note..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>Coin Cost *</Label>
              <Input
                type="number"
                min="1"
                value={itemForm.coinCost}
                onChange={(e) => setItemForm((p) => ({ ...p, coinCost: e.target.value }))}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setItemDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={savingItem}>
                {savingItem && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingItem ? 'Save' : 'Create Reward'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
