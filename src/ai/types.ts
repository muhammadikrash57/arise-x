/** Response shapes the AI provider must return. The provider parses and
 *  validates these; the UI never trusts raw model output blindly. */

export interface PlanItem {
  /** Short label, e.g. "Workout", "Deep work — design tokens". */
  label: string;
  kind: 'task' | 'habit' | 'goal' | 'focus' | 'break' | 'other';
  /** Optional context, e.g. "due 18:30", "remaining 68/100". */
  detail?: string;
  /** Suggested minutes if the AI estimated one. */
  minutes?: number;
}

export interface PlanBlock {
  period: string;
  items: PlanItem[];
}

export interface DailyPlan {
  blocks: PlanBlock[];
  /** One-line rationale or tip. */
  note?: string;
}

export interface HabitSuggestion {
  name: string;
  why: string;
  category: string;
  frequency: 'daily' | 'weekly' | 'weekdays';
  /** For weekly habits: times per week. */
  weeklyTarget?: number;
  /** Measurement target, e.g. 30. */
  target?: number;
  /** Unit, e.g. 'minutes'. */
  unit?: string;
}

export interface WeeklyReview {
  wentWell: string[];
  weakAreas: string[];
  consistentHabits: string[];
  missedHabits: string[];
  goalProgress: string;
  focusPerformance: string;
  improvements: string[];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}
