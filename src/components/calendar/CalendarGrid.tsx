import { fromDateKey, toDateKey, todayKey } from '../../utils/dates';
import type { DateKey } from '../../types/models';

export interface DayInfo {
  date: DateKey;
  taskCount: number;
  tasksDone: number;
  /** Habit check-ins logged that day (any habit). */
  habitsDone: number;
  /** Daily/weekday/custom habits that were due that day. */
  habitsScheduled: number;
  focusMinutes: number;
}

export type DayStatus = 'none' | 'completed' | 'partial' | 'missed';

/** Combine expected obligations with what was actually completed. */
export function dayStatus(info: DayInfo | undefined, date?: DateKey): DayStatus {
  if (!info) return 'none';
  // A future date can't be missed or completed yet.
  if (date && date > todayKey()) return 'none';
  const expected = (info.taskCount ?? 0) + (info.habitsScheduled ?? 0);
  if (expected === 0) return 'none';
  const done = Math.min(expected, (info.tasksDone ?? 0) + Math.min(expected, info.habitsDone ?? 0));
  if (done >= expected) return 'completed';
  if (done === 0) return 'missed';
  return 'partial';
}

interface CalendarGridProps {
  year: number;
  month: number; // 0–11
  info: Record<string, DayInfo>;
  selected: DateKey | null;
  onSelect: (date: DateKey) => void;
  /** 0 = Sunday, 1 = Monday. */
  weekStartsOn?: 0 | 1;
}

const WEEKDAYS_SUNDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_MONDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Grid whose first column follows the configured week start. */
export function CalendarGrid({ year, month, info, selected, onSelect, weekStartsOn = 1 }: CalendarGridProps) {
  const today = todayKey();
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 7 - weekStartsOn) % 7; // configured start = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const weekdays = weekStartsOn === 0 ? WEEKDAYS_SUNDAY : WEEKDAYS_MONDAY;

  const cells: (DateKey | null)[] = [];
  for (let i = 0; i < totalCells; i++) {
    const day = i - startOffset + 1;
    cells.push(day >= 1 && day <= daysInMonth ? toDateKey(new Date(year, month, day)) : null);
  }

  return (
    <div className="calendar-grid">
      {weekdays.map((w) => (
        <div key={w} className="calendar-weekday">
          {w}
        </div>
      ))}
      {cells.map((date, i) => {
        if (!date) return <div key={i} className="calendar-cell calendar-cell--empty" />;
        const day = info[date];
        const isToday = date === today;
        const isSelected = date === selected;
        const tasksDone = day?.tasksDone ?? 0;
        const habitsDone = day?.habitsDone ?? 0;
        const focus = day?.focusMinutes ?? 0;
        const status = dayStatus(day, date);
        const hasTasks = (day?.taskCount ?? 0) > 0;

        return (
          <button
            key={i}
            type="button"
            className={[
              'calendar-cell',
              `calendar-cell--${status}`,
              isToday ? 'calendar-cell--today' : '',
              isSelected ? 'calendar-cell--selected' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => onSelect(date)}
            aria-label={`${fromDateKey(date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} — ${status}`}
          >
            <span className="calendar-day-num">{fromDateKey(date).getDate()}</span>
            <span className="calendar-markers">
              {hasTasks && (
                <span className={`calendar-marker calendar-marker--tasks${status === 'completed' ? ' calendar-marker--all' : ''}`} />
              )}
              {habitsDone > 0 && <span className="calendar-marker calendar-marker--habits" />}
              {focus > 0 && <span className="calendar-marker calendar-marker--focus" />}
              {tasksDone > 0 && <span className="calendar-count">{tasksDone}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function monthRange(year: number, month: number): { start: DateKey; end: DateKey } {
  const start = toDateKey(new Date(year, month, 1));
  const end = toDateKey(new Date(year, month + 1, 0));
  return { start, end };
}

export function addMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

