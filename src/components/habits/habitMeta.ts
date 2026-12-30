import {
  Activity,
  Bike,
  BookOpen,
  Brain,
  Camera,
  Code2,
  Coffee,
  Droplets,
  Dumbbell,
  Globe,
  Heart,
  Moon,
  Music,
  PenTool,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export const HABIT_ICONS: Record<string, LucideIcon> = {
  Dumbbell,
  BookOpen,
  Brain,
  Code2,
  Droplets,
  Moon,
  Coffee,
  Music,
  Heart,
  PenTool,
  Bike,
  Sparkles,
  Activity,
  Globe,
  Wallet,
  Camera,
  Smartphone,
};

export const HABIT_ICON_KEYS = Object.keys(HABIT_ICONS);

export const HABIT_COLORS = ['#A50018', '#D9AD58', '#E04B5E', '#7A0012', '#C42B42', '#D8BFB4'];

export function habitIcon(key: string): LucideIcon {
  return HABIT_ICONS[key] ?? Sparkles;
}

export function habitColor(color: string): string {
  return HABIT_COLORS.includes(color) ? color : '#A50018';
}
