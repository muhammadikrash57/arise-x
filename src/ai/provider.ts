/**
 * AI provider abstraction.
 *
 * Ships with one implementation: an OpenAI-compatible HTTP client that works
 * against any `/chat/completions` endpoint (OpenAI, OpenRouter, Azure OpenAI,
 * local Ollama/LM Studio, …) using the browser's fetch. If nothing is
 * configured, `createProvider` returns a disabled provider and the UI shows a
 * graceful empty state — the app never breaks and never fakes a response.
 *
 * Configuration precedence:
 *   1. User-supplied settings (API key / base URL / model in Settings, stored
 *      in AppSettings → localStorage).
 *   2. Build-time env vars: VITE_AI_API_KEY, VITE_AI_BASE_URL, VITE_AI_MODEL.
 */

import type { AppSettings } from '../types/models';
import type { ChatMessage, DailyPlan, HabitSuggestion, WeeklyReview } from './types';
import type { AiContext } from './context';

export class AiError extends Error {}

export interface AiProvider {
  readonly id: string;
  readonly configured: boolean;
  dailyPlan(ctx: AiContext): Promise<DailyPlan>;
  suggestHabits(ctx: AiContext): Promise<HabitSuggestion[]>;
  progressAnalysis(ctx: AiContext): Promise<string>;
  weeklyReview(ctx: AiContext): Promise<WeeklyReview>;
  chat(ctx: AiContext, history: ChatMessage[], question: string): Promise<string>;
}

const ENV = {
  apiKey: (import.meta.env.VITE_AI_API_KEY as string | undefined) ?? '',
  baseUrl: (import.meta.env.VITE_AI_BASE_URL as string | undefined) ?? 'https://api.openai.com/v1',
  model: (import.meta.env.VITE_AI_MODEL as string | undefined) ?? 'gpt-4o-mini',
};

export interface AiSettingsInput {
  aiEnabled: boolean;
  aiApiKey: string;
  aiBaseUrl: string;
  aiModel: string;
}

/** Parse model output that may be wrapped in ```json fences. Handles both
 *  object and array payloads, and strips prose around the JSON. */
function parseJson<T>(raw: string): T {
  let text = raw.trim();
  const fence = text.match(/^```(?:json)?\s*([\s\S]*?)```$/);
  if (fence) text = fence[1]!.trim();
  const isArray = text.startsWith('[');
  const start = text.indexOf(isArray ? '[' : '{');
  const end = text.lastIndexOf(isArray ? ']' : '}');
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AiError('The AI returned an unreadable response. Try again.');
  }
}

const SYSTEM_PREAMBLE = `You are the Arise X productivity assistant — a disciplined, concise coach.
You are given a JSON snapshot of the user's actual activity (tasks, habits, goals, focus, completion stats). Base every answer strictly on that data. Never invent tasks, habits, goals, or statistics that are not present in the snapshot. If the data is empty or insufficient, say so plainly and suggest a small concrete first step instead of fabricating numbers.
Format: short, actionable, warm but no fluff. Use the user's first name sparingly.`;

const DAILY_PLAN_SCHEMA = `Return ONLY a JSON object with this shape (no markdown):
{"blocks":[{"period":"Morning","items":[{"label":"Workout — Morning Run","kind":"task|habit|goal|focus|break|other","detail":"optional context","minutes":30}]}],"note":"one-line tip"}`;

const HABIT_SCHEMA = `Return ONLY a JSON array (no markdown) of 2-4 habit suggestions for this user:
[{"name":"short actionable habit name","why":"one sentence tied to the user's goals or gaps","category":"Health|Fitness|Learning|Work|Personal|Finance|Reading|Other","frequency":"daily|weekly|weekdays","weeklyTarget":4,"target":30,"unit":"minutes"}]`;

const REVIEW_SCHEMA = `Return ONLY a JSON object with this exact shape (no markdown):
{"wentWell":["..."],"weakAreas":["..."],"consistentHabits":["..."],"missedHabits":["..."],"goalProgress":"one or two sentences","focusPerformance":"one or two sentences","improvements":["..."]}`;

function validateDailyPlan(raw: DailyPlan): DailyPlan {
  if (!Array.isArray(raw.blocks) || raw.blocks.length === 0) {
    throw new AiError('The AI did not return a plan. Try again.');
  }
  return {
    blocks: raw.blocks.map((b) => ({
      period: String(b.period ?? 'Task'),
      items: (Array.isArray(b.items) ? b.items : []).map((i) => ({
        label: String(i.label ?? ''),
        kind: ['task', 'habit', 'goal', 'focus', 'break', 'other'].includes(i.kind) ? i.kind : 'other',
        detail: i.detail ? String(i.detail) : undefined,
        minutes: typeof i.minutes === 'number' && i.minutes > 0 ? Math.round(i.minutes) : undefined,
      })),
    })),
    note: raw.note ? String(raw.note) : undefined,
  };
}

function validateHabits(raw: unknown): HabitSuggestion[] {
  const list = Array.isArray(raw) ? raw : [];
  const out: HabitSuggestion[] = [];
  for (const item of list as Record<string, unknown>[]) {
    if (!item || typeof item.name !== 'string' || !item.name.trim()) continue;
    const frequency = ['daily', 'weekly', 'weekdays'].includes(String(item.frequency))
      ? (item.frequency as HabitSuggestion['frequency'])
      : 'daily';
    out.push({
      name: item.name.trim().slice(0, 60),
      why: typeof item.why === 'string' ? item.why.slice(0, 200) : '',
      category: typeof item.category === 'string' && item.category ? item.category : 'Other',
      frequency,
      weeklyTarget: typeof item.weeklyTarget === 'number' ? Math.max(1, Math.round(item.weeklyTarget)) : undefined,
      target: typeof item.target === 'number' && item.target > 0 ? item.target : undefined,
      unit: typeof item.unit === 'string' ? item.unit.slice(0, 20) : undefined,
    });
  }
  if (out.length === 0) throw new AiError('The AI did not return any habit suggestions. Try again.');
  return out;
}

function validateReview(raw: WeeklyReview): WeeklyReview {
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  return {
    wentWell: arr(raw.wentWell).slice(0, 6),
    weakAreas: arr(raw.weakAreas).slice(0, 6),
    consistentHabits: arr(raw.consistentHabits).slice(0, 6),
    missedHabits: arr(raw.missedHabits).slice(0, 6),
    goalProgress: str(raw.goalProgress),
    focusPerformance: str(raw.focusPerformance),
    improvements: arr(raw.improvements).slice(0, 6),
  };
}

class DisabledProvider implements AiProvider {
  readonly id = 'disabled';
  readonly configured = false;
  private throwDisabled(): never {
    throw new AiError('No AI provider is configured.');
  }
  dailyPlan(): Promise<DailyPlan> {
    this.throwDisabled();
  }
  suggestHabits(): Promise<HabitSuggestion[]> {
    this.throwDisabled();
  }
  progressAnalysis(): Promise<string> {
    this.throwDisabled();
  }
  weeklyReview(): Promise<WeeklyReview> {
    this.throwDisabled();
  }
  chat(): Promise<string> {
    this.throwDisabled();
  }
}

class OpenAiCompatibleProvider implements AiProvider {
  readonly id = 'openai-compatible';
  readonly configured = true;

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string,
    private readonly model: string,
  ) {}

  private async complete(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
    opts: { temperature?: number; maxTokens?: number; json?: boolean } = {},
  ): Promise<string> {
    const url = `${this.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const body: Record<string, unknown> = {
      model: this.model,
      messages,
      temperature: opts.temperature ?? 0.4,
      ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
    };
    if (opts.json) body.response_format = { type: 'json_object' };

    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (e) {
      throw new AiError(
        e instanceof DOMException && e.name === 'TimeoutError'
          ? 'The AI request timed out. Try again.'
          : 'Could not reach the AI provider. Check your connection and settings.',
      );
    }

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const err = (await res.json()) as { error?: { message?: string } };
        if (err?.error?.message) detail = err.error.message;
      } catch {
        /* keep status-based message */
      }
      throw new AiError(`The AI provider returned an error (${detail}).`);
    }

    let payload: { choices?: { message?: { content?: unknown } }[] };
    try {
      payload = (await res.json()) as typeof payload;
    } catch {
      throw new AiError('The AI provider returned an unreadable response.');
    }
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new AiError('The AI provider returned an empty response.');
    }
    return content;
  }

  async dailyPlan(ctx: AiContext): Promise<DailyPlan> {
    const raw = await this.complete(
      [
        { role: 'system', content: SYSTEM_PREAMBLE },
        {
          role: 'user',
          content: `User data: ${JSON.stringify(ctx)}\n\nCreate an optimized plan for today (${ctx.today}). Consider due tasks, scheduled habits, goal deadlines, focus needs and the user's recent patterns. ${DAILY_PLAN_SCHEMA}`,
        },
      ],
      { json: true, maxTokens: 1200 },
    );
    return validateDailyPlan(parseJson<DailyPlan>(raw));
  }

  async suggestHabits(ctx: AiContext): Promise<HabitSuggestion[]> {
    const raw = await this.complete(
      [
        { role: 'system', content: SYSTEM_PREAMBLE },
        {
          role: 'user',
          content: `User data: ${JSON.stringify(ctx)}\n\nSuggest habits that would most move the user's goals and close their biggest gaps. ${HABIT_SCHEMA}`,
        },
      ],
      { json: true, maxTokens: 800 },
    );
    return validateHabits(parseJson<unknown>(raw));
  }

  async progressAnalysis(ctx: AiContext): Promise<string> {
    return this.complete(
      [
        { role: 'system', content: SYSTEM_PREAMBLE },
        {
          role: 'user',
          content: `User data: ${JSON.stringify(ctx)}\n\nWrite 3-5 sharp, data-grounded insights about this user's productivity. Each insight should be one short paragraph, referencing specific numbers or patterns in the data (e.g. completion rates, habit consistency, focus totals, discipline score). Plain text, no markdown headers.`,
        },
      ],
      { temperature: 0.5, maxTokens: 700 },
    );
  }

  async weeklyReview(ctx: AiContext): Promise<WeeklyReview> {
    const raw = await this.complete(
      [
        { role: 'system', content: SYSTEM_PREAMBLE },
        {
          role: 'user',
          content: `User data: ${JSON.stringify(ctx)}\n\nWrite a weekly review based ONLY on this data. ${REVIEW_SCHEMA}`,
        },
      ],
      { json: true, maxTokens: 1000 },
    );
    return validateReview(parseJson<WeeklyReview>(raw));
  }

  async chat(ctx: AiContext, history: ChatMessage[], question: string): Promise<string> {
    const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
      { role: 'system', content: `${SYSTEM_PREAMBLE}\nUser data: ${JSON.stringify(ctx)}` },
      ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: question },
    ];
    return this.complete(messages, { temperature: 0.6, maxTokens: 900 });
  }
}

export function createProvider(settings: AiSettingsInput): AiProvider {
  const key = settings.aiApiKey.trim() || ENV.apiKey;
  const baseUrl = settings.aiBaseUrl.trim() || ENV.baseUrl;
  const model = settings.aiModel.trim() || ENV.model;
  if (!settings.aiEnabled || !key) return new DisabledProvider();
  return new OpenAiCompatibleProvider(key, baseUrl, model);
}

/** Snapshot of what the current settings resolve to (for the Settings UI). */
export function resolvedAiConfig(settings: AiSettingsInput): {
  configured: boolean;
  baseUrl: string;
  model: string;
  keySet: boolean;
  source: 'settings' | 'env' | 'none';
} {
  const key = settings.aiApiKey.trim() || ENV.apiKey;
  const baseUrl = settings.aiBaseUrl.trim() || ENV.baseUrl;
  const model = settings.aiModel.trim() || ENV.model;
  return {
    configured: settings.aiEnabled && Boolean(key),
    baseUrl,
    model,
    keySet: Boolean(key),
    source: settings.aiApiKey.trim() ? 'settings' : ENV.apiKey ? 'env' : 'none',
  };
}

export function settingsToAiInput(s: AppSettings): AiSettingsInput {
  return {
    aiEnabled: s.aiEnabled,
    aiApiKey: s.aiApiKey ?? '',
    aiBaseUrl: s.aiBaseUrl ?? '',
    aiModel: s.aiModel ?? '',
  };
}
