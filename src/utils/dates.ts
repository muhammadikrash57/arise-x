/** Date helpers. All day keys are local-timezone YYYY-MM-DD strings. */

import type { DateKey } from '../types/models';

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(date: Date): DateKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1);
}

export function todayKey(): DateKey {
  return toDateKey(new Date());
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** ISO timestamp in local time (not UTC) for createdAt/updatedAt fields. */
export function nowIso(): string {
  const d = new Date();
  return `${toDateKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Week start keyed to the configured first day (1 = Monday, 0 = Sunday). */
export function startOfWeek(key: DateKey, start: 0 | 1 = 1): DateKey {
  const d = fromDateKey(key);
  const day = d.getDay(); // 0 = Sunday
  const diff = (day + 7 - start) % 7;
  d.setDate(d.getDate() - diff);
  return toDateKey(d);
}

/** All date keys from `start` to `end` inclusive. */
export function rangeKeys(start: DateKey, end: DateKey): DateKey[] {
  const out: DateKey[] = [];
  let cur = start;
  while (cur <= end) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

export function formatLong(key: DateKey): string {
  return fromDateKey(key).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatShort(key: DateKey): string {
  return fromDateKey(key).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthYear(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function weekdayLetter(key: DateKey): string {
  return fromDateKey(key).toLocaleDateString(undefined, { weekday: 'short' })[0] ?? '?';
}

export function daysBetween(a: DateKey, b: DateKey): number {
  const da = fromDateKey(a).getTime();
  const db = fromDateKey(b).getTime();
  return Math.round((db - da) / 86_400_000);
}

/** Relative time for notification timestamps, e.g. 'just now', '5m ago'. */
export function timeAgo(iso: string): string {
  const d = new Date(iso.replace('T', ' '));
  const mins = Math.floor((Date.now() - d.getTime()) / 60_000);
  if (!Number.isFinite(mins) || mins < 0) return iso.slice(0, 10);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return iso.slice(0, 10);
}

/** Time-of-day greeting used on the dashboard. */
export function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Burning the midnight oil';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
