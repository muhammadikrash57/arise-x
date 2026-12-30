import {
  BarChart3,
  CalendarDays,
  LayoutDashboard,
  ListTodo,
  Repeat,
  Settings,
  Sparkles,
  Target,
  Timer,
  Trophy,
  User,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export const MAIN_NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/tasks', label: "Today's Tasks", icon: ListTodo },
  { to: '/habits', label: 'Habits', icon: Repeat },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/focus', label: 'Focus', icon: Timer },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/achievements', label: 'Achievements', icon: Trophy },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
];

export const BOTTOM_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
  { to: '/habits', label: 'Habits', icon: Repeat },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/focus', label: 'Focus', icon: Timer },
];

/** Remaining destinations reachable from the mobile "More" sheet. */
export const MORE_NAV: NavItem[] = [
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/achievements', label: 'Achievements', icon: Trophy },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function titleForPath(pathname: string): string {
  const item = [...MAIN_NAV, ...MORE_NAV].find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));
  return item?.label ?? 'Arise X';
}
