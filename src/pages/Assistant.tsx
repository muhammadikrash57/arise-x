import { useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  BarChart3,
  Bot,
  CalendarRange,
  Check,
  Coffee,
  ListTodo,
  Loader2,
  MessageSquare,
  Plus,
  Repeat,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Wand2,
} from 'lucide-react';
import { useApp } from '../data/AppStore';
import { useToast } from '../components/ui/Toast';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard } from '../components/ui/GlassCard';
import { NeonButton } from '../components/ui/NeonButton';
import { EmptyState } from '../components/ui/EmptyState';
import { buildAiContext } from '../ai/context';
import { AiError, createProvider, settingsToAiInput } from '../ai/provider';
import type { ChatMessage, DailyPlan, HabitSuggestion, WeeklyReview } from '../ai/types';
import { todayKey } from '../utils/dates';
import type { HabitInput } from '../data/AppStore';

type Tab = 'planner' | 'habits' | 'insights' | 'review' | 'chat';

const TABS: { key: Tab; label: string; icon: typeof Sparkles }[] = [
  { key: 'planner', label: 'Daily Planner', icon: CalendarRange },
  { key: 'habits', label: 'Habit Ideas', icon: Repeat },
  { key: 'insights', label: 'Insights', icon: BarChart3 },
  { key: 'review', label: 'Weekly Review', icon: Wand2 },
  { key: 'chat', label: 'Chat', icon: MessageSquare },
];

const KIND_ICON: Record<string, typeof ListTodo> = {
  task: ListTodo,
  habit: Repeat,
  goal: Target,
  focus: Timer,
  break: Coffee,
  other: Sparkles,
};

const CATEGORY_COLOR: Record<string, string> = {
  Health: '#FFB463',
  Fitness: '#FF9B35',
  Learning: '#E08245',
  Work: '#FF9B35',
  Personal: '#D97A3A',
  Finance: '#FFB463',
  Reading: '#C9A99A',
  Other: '#762509',
};

export function Assistant() {
  const { data, addHabit } = useApp();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('planner');

  const provider = useMemo(() => createProvider(settingsToAiInput(data.settings)), [data.settings]);
  const ctx = useMemo(() => buildAiContext(data), [data]);
  const configured = provider.configured;

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [suggestions, setSuggestions] = useState<HabitSuggestion[] | null>(null);
  const [createdHabits, setCreatedHabits] = useState<Set<string>>(new Set());
  const [insights, setInsights] = useState<string | null>(null);
  const [review, setReview] = useState<WeeklyReview | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  const run = async (key: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof AiError ? e.message : 'Something went wrong while contacting the AI. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const genPlan = () =>
    run('planner', async () => {
      setPlan(await provider.dailyPlan(ctx));
    });

  const genHabits = () =>
    run('habits', async () => {
      setSuggestions(await provider.suggestHabits(ctx));
    });

  const genInsights = () =>
    run('insights', async () => {
      setInsights(await provider.progressAnalysis(ctx));
    });

  const genReview = () =>
    run('review', async () => {
      setReview(await provider.weeklyReview(ctx));
    });

  const approveHabit = (s: HabitSuggestion) => {
    const input: HabitInput = {
      name: s.name,
      description: s.why || undefined,
      icon: 'Sparkles',
      color: CATEGORY_COLOR[s.category] ?? '#FF0011',
      category: s.category || 'Other',
      schedule:
        s.frequency === 'weekly'
          ? { type: 'weekly' }
          : s.frequency === 'weekdays'
            ? { type: 'weekdays', days: [1, 2, 3, 4, 5] }
            : { type: 'daily' },
      weeklyTarget: s.weeklyTarget ?? 3,
      target: s.target ?? 1,
      unit: s.unit ?? '×',
      difficulty: 'medium',
      reminderEnabled: false,
      reminderTime: null,
      startDate: todayKey(),
      endDate: null,
    };
    addHabit(input);
    setCreatedHabits((prev) => new Set(prev).add(s.name));
    toast.success('Habit created', `"${s.name}" added to your habits.`);
  };

  const approveAll = () => {
    if (!suggestions) return;
    for (const s of suggestions) {
      if (!createdHabits.has(s.name)) approveHabit(s);
    }
  };

  const sendChat = (e: FormEvent) => {
    e.preventDefault();
    const question = chatInput.trim();
    if (!question || busy) return;
    setChatInput('');
    const history = [...chatHistory, { role: 'user' as const, content: question }];
    setChatHistory(history);
    setBusy('chat');
    setError(null);
    provider
      .chat(ctx, history, question)
      .then((answer) => setChatHistory((prev) => [...prev, { role: 'assistant', content: answer }]))
      .catch((err: unknown) => {
        setError(err instanceof AiError ? err.message : 'Something went wrong while contacting the AI. Please try again.');
        setChatHistory((prev) => prev.filter((m) => m.content !== question));
      })
      .finally(() => setBusy(null));
  };

  const prompt = (q: string) => {
    setTab('chat');
    setChatInput(q);
    setChatHistory((prev) => [...prev, { role: 'user', content: q }]);
    setBusy('chat');
    setError(null);
    provider
      .chat(ctx, [...chatHistory, { role: 'user', content: q }], q)
      .then((answer) => setChatHistory((prev) => [...prev, { role: 'assistant', content: answer }]))
      .catch((err: unknown) => {
        setError(err instanceof AiError ? err.message : 'Something went wrong while contacting the AI. Please try again.');
        setChatHistory((prev) => prev.filter((m) => m.content !== q));
      })
      .finally(() => setBusy(null));
  };

  return (
    <>
      <PageHeader
        title="AI Assistant"
        subtitle="Your discipline coach — plans, habits, insights."
        actions={
          <div className="segmented" role="tablist" aria-label="AI assistant sections">
            {TABS.map(({ key, label, icon: Ico }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`segment${tab === key ? ' segment--active' : ''}`}
                onClick={() => setTab(key)}
              >
                <Ico size={14} /> {label}
              </button>
            ))}
          </div>
        }
      />

      {!configured ? (
        <GlassCard className="ai-disabled">
          <div className="ai-disabled-icon">
            <Bot size={26} />
          </div>
          <h2 className="panel-title">AI Assistant is not configured</h2>
          <p className="ai-disabled-text">
            Arise X ships with a provider-agnostic AI client, but no provider is connected yet. To enable it,
            open <strong>Settings → AI Assistant</strong> and add an API key for any OpenAI-compatible endpoint
            (OpenAI, OpenRouter, Ollama, …). Nothing is sent until you configure it — the rest of Arise X is
            unaffected.
          </p>
          <div className="ai-disabled-list">
            {TABS.map(({ key, label, icon: Ico }) => (
              <span key={key} className="ai-disabled-item">
                <Ico size={14} /> {label}
              </span>
            ))}
          </div>
        </GlassCard>
      ) : (
        <div className="ai-grid">
          <GlassCard className="ai-privacy-note">
            <ShieldCheck size={16} />
            <span>
              The AI only receives a sanitized summary of your activity — task/habit/goal names and aggregate
              stats. Your notes, descriptions, email and notification contents are never sent.
            </span>
          </GlassCard>

          {error && (
            <div className="ai-error" role="alert">
              <span>{error}</span>
              {busy === null && (
                <button type="button" className="link-btn" onClick={() => setError(null)}>
                  Dismiss
                </button>
              )}
            </div>
          )}

          {tab === 'planner' && (
            <GlassCard className="ai-panel">
              <div className="panel-head">
                <h2 className="panel-title">
                  <CalendarRange size={16} /> Today's optimized plan
                </h2>
                <span className="panel-sub">Tasks · habits · goals · deadlines</span>
              </div>
              {!plan ? (
                <div className="ai-action">
                  <p className="ai-action-text">
                    The AI will read your due tasks, scheduled habits, goal deadlines, focus history and recent
                    completion patterns, then propose a balanced day.
                  </p>
                  <NeonButton onClick={genPlan} disabled={busy !== null}>
                    {busy === 'planner' ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />}
                    Generate daily plan
                  </NeonButton>
                </div>
              ) : (
                <>
                  {plan.note && <p className="ai-note">{plan.note}</p>}
                  <div className="ai-plan">
                    {plan.blocks.map((block, bi) => (
                      <div key={bi} className="ai-plan-block">
                        <div className="ai-plan-period">{block.period}</div>
                        {block.items.length === 0 ? (
                          <p className="ai-plan-empty">Nothing scheduled here.</p>
                        ) : (
                          <ul className="ai-plan-list">
                            {block.items.map((item, ii) => {
                              const Ico = KIND_ICON[item.kind] ?? Sparkles;
                              return (
                                <li key={ii} className={`ai-plan-item ai-plan-item--${item.kind}`}>
                                  <span className="ai-plan-item-icon">
                                    <Ico size={14} />
                                  </span>
                                  <span className="ai-plan-item-label">
                                    {item.label}
                                    {item.detail && <em className="ai-plan-item-detail">{item.detail}</em>}
                                  </span>
                                  {item.minutes ? <span className="ai-plan-item-min">{item.minutes}m</span> : null}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                  <NeonButton variant="ghost" size="sm" onClick={genPlan} disabled={busy !== null}>
                    {busy === 'planner' ? <Loader2 size={15} className="spin" /> : null} Regenerate
                  </NeonButton>
                </>
              )}
            </GlassCard>
          )}

          {tab === 'habits' && (
            <GlassCard className="ai-panel">
              <div className="panel-head">
                <h2 className="panel-title">
                  <Repeat size={16} /> Habit ideas
                </h2>
                <span className="panel-sub">Based on your goals and gaps — approve before creating</span>
              </div>
              {!suggestions ? (
                <div className="ai-action">
                  <p className="ai-action-text">
                    The AI studies your goals and habit consistency to suggest habits that would move you
                    forward. Nothing is created until you approve.
                  </p>
                  <NeonButton onClick={genHabits} disabled={busy !== null}>
                    {busy === 'habits' ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />}
                    Suggest habits
                  </NeonButton>
                </div>
              ) : (
                <>
                  <div className="ai-suggest-head">
                    <span className="ai-suggest-count">{suggestions.length} suggestions</span>
                    <NeonButton variant="secondary" size="sm" onClick={approveAll} disabled={busy !== null}>
                      <Plus size={14} /> Create all
                    </NeonButton>
                  </div>
                  <div className="ai-suggestions">
                    {suggestions.map((s, i) => {
                      const created = createdHabits.has(s.name);
                      return (
                        <div key={`${s.name}-${i}`} className={`ai-suggestion${created ? ' ai-suggestion--created' : ''}`}>
                          <div className="ai-suggestion-head">
                            <span className="ai-suggestion-name">{s.name}</span>
                            <span className="ai-suggestion-freq">
                              {s.frequency === 'weekly'
                                ? `${s.weeklyTarget ?? 3}×/week`
                                : s.frequency === 'weekdays'
                                  ? 'weekdays'
                                  : 'daily'}
                              {s.target ? ` · ${s.target}${s.unit ? ` ${s.unit}` : ''}` : ''}
                            </span>
                          </div>
                          {s.why && <p className="ai-suggestion-why">{s.why}</p>}
                          <div className="ai-suggestion-foot">
                            <span className="badge badge--dim">{s.category}</span>
                            {created ? (
                              <span className="ai-created">
                                <Check size={13} /> Created
                              </span>
                            ) : (
                              <NeonButton size="sm" variant="ghost" onClick={() => approveHabit(s)} disabled={busy !== null}>
                                <Plus size={14} /> Create habit
                              </NeonButton>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <NeonButton variant="ghost" size="sm" onClick={genHabits} disabled={busy !== null}>
                    {busy === 'habits' ? <Loader2 size={15} className="spin" /> : null} New suggestions
                  </NeonButton>
                </>
              )}
            </GlassCard>
          )}

          {tab === 'insights' && (
            <GlassCard className="ai-panel">
              <div className="panel-head">
                <h2 className="panel-title">
                  <BarChart3 size={16} /> Progress analysis
                </h2>
                <span className="panel-sub">Grounded in your real statistics</span>
              </div>
              {!insights ? (
                <div className="ai-action">
                  <p className="ai-action-text">
                    The AI reads your completion rates, habit consistency, focus totals and discipline score to
                    surface patterns worth acting on.
                  </p>
                  <NeonButton onClick={genInsights} disabled={busy !== null}>
                    {busy === 'insights' ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />}
                    Analyze progress
                  </NeonButton>
                </div>
              ) : (
                <>
                  <div className="ai-insights">{insights}</div>
                  <NeonButton variant="ghost" size="sm" onClick={genInsights} disabled={busy !== null}>
                    {busy === 'insights' ? <Loader2 size={15} className="spin" /> : null} Refresh insights
                  </NeonButton>
                </>
              )}
            </GlassCard>
          )}

          {tab === 'review' && (
            <GlassCard className="ai-panel">
              <div className="panel-head">
                <h2 className="panel-title">
                  <Wand2 size={16} /> Weekly review
                </h2>
                <span className="panel-sub">What went well, what to improve</span>
              </div>
              {!review ? (
                <div className="ai-action">
                  <p className="ai-action-text">
                    Get a structured weekly report: wins, weak areas, consistent and missed habits, goal and
                    focus performance, plus concrete improvements.
                  </p>
                  <NeonButton onClick={genReview} disabled={busy !== null}>
                    {busy === 'review' ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />}
                    Generate weekly review
                  </NeonButton>
                </div>
              ) : (
                <>
                  <div className="ai-review">
                    <ReviewSection title="What went well" items={review.wentWell} color="var(--success)" />
                    <ReviewSection title="Weak areas" items={review.weakAreas} color="var(--warning)" />
                    <ReviewSection title="Most consistent habits" items={review.consistentHabits} color="var(--cyan)" />
                    <ReviewSection title="Missed habits" items={review.missedHabits} color="var(--danger)" />
                    {review.goalProgress && <ReviewSection title="Goal progress" text={review.goalProgress} />}
                    {review.focusPerformance && <ReviewSection title="Focus performance" text={review.focusPerformance} />}
                    <ReviewSection title="Suggested improvements" items={review.improvements} color="var(--violet-soft)" />
                  </div>
                  <NeonButton variant="ghost" size="sm" onClick={genReview} disabled={busy !== null}>
                    {busy === 'review' ? <Loader2 size={15} className="spin" /> : null} Regenerate
                  </NeonButton>
                </>
              )}
            </GlassCard>
          )}

          {tab === 'chat' && (
            <GlassCard className="ai-panel ai-chat-panel">
              <div className="panel-head">
                <h2 className="panel-title">
                  <MessageSquare size={16} /> Ask the assistant
                </h2>
                <span className="panel-sub">Uses your sanitized activity data</span>
              </div>
              <div className="ai-chat">
                {chatHistory.length === 0 ? (
                  <EmptyState
                    icon={Bot}
                    title="What's on your mind?"
                    description="Try: What should I focus on today? · Why is my productivity dropping? · Create a routine for my Python goal."
                  />
                ) : (
                  <div className="ai-chat-list">
                    {chatHistory.map((m, i) => (
                      <div key={i} className={`ai-chat-msg ai-chat-msg--${m.role}`}>
                        {m.content}
                      </div>
                    ))}
                    {busy === 'chat' && (
                      <div className="ai-chat-msg ai-chat-msg--assistant ai-chat-typing">
                        <Loader2 size={14} className="spin" /> Thinking…
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                )}
              </div>
              <div className="ai-chat-quick">
                {['What should I focus on today?', 'Why is my productivity dropping?', 'Create a routine for my Python goal.', 'Which habit should I improve?'].map((q) => (
                  <button key={q} type="button" className="ai-chat-chip" onClick={() => prompt(q)} disabled={busy !== null}>
                    {q}
                  </button>
                ))}
              </div>
              <form className="ai-chat-form" onSubmit={sendChat}>
                <input
                  className="input"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about your productivity…"
                  aria-label="Ask the AI assistant"
                  maxLength={500}
                />
                <NeonButton type="submit" disabled={!chatInput.trim() || busy !== null} aria-label="Send message">
                  <Send size={15} />
                </NeonButton>
              </form>
            </GlassCard>
          )}
        </div>
      )}
    </>
  );
}

function ReviewSection({ title, items, text, color }: { title: string; items?: string[]; text?: string; color?: string }) {
  const has = items && items.length > 0;
  if (!has && !text) return null;
  return (
    <div className="ai-review-section">
      <div className="ai-review-title" style={color ? { color } : undefined}>
        {title}
      </div>
      {has ? (
        <ul className="ai-review-list">
          {items!.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      ) : (
        <p className="ai-review-text">{text}</p>
      )}
    </div>
  );
}
