import {
  LayoutDashboard,
  CheckSquare,
  Target,
  Repeat,
  Timer,
  CalendarDays,
  BarChart3,
  Trophy,
  Sparkles,
  Bell,
  Settings,
} from 'lucide-react';

export const NAV_GROUPS = [
  {
    label: 'Command Center',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/tasks', label: 'My Tasks', icon: CheckSquare },
      { to: '/goals', label: 'Goals & Projects', icon: Target },
      { to: '/habits', label: 'Habits & Routines', icon: Repeat },
      { to: '/focus', label: 'Focus Timer', icon: Timer },
      { to: '/calendar', label: 'Calendar & Timeline', icon: CalendarDays },
    ],
  },
  {
    label: 'Insights & Growth',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/rewards', label: 'Rewards & Shop', icon: Trophy },
      { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/settings', label: 'Settings & Profile', icon: Settings },
    ],
  },
];

export const PAGE_TITLES = {
  '/': { title: 'Dashboard', subtitle: 'Your personal productivity command center' },
  '/tasks': { title: 'My Tasks', subtitle: 'Manage deadlines, subtasks, and priorities' },
  '/goals': { title: 'Goals & Projects', subtitle: 'Track long-term milestones and progress' },
  '/habits': { title: 'Habits & Routines', subtitle: 'Build daily consistency and streaks' },
  '/focus': { title: 'Focus Timer', subtitle: 'Timestamp-accurate deep work tracking' },
  '/calendar': { title: 'Calendar & Timeline', subtitle: 'Daily, weekly, and monthly schedule' },
  '/analytics': { title: 'Analytics', subtitle: 'Focus trends, scores, and reports' },
  '/rewards': { title: 'Rewards & Achievements', subtitle: 'XP, coins, streaks, and custom shop' },
  '/assistant': { title: 'AI Productivity Assistant', subtitle: 'Context-aware planning and overload checks' },
  '/notifications': { title: 'Notifications', subtitle: 'Deadlines, habit alerts, and summaries' },
  '/settings': { title: 'Settings & Profile', subtitle: 'Account, targets, preferences, and categories' },
};
