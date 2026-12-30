import { useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  Bot,
  Database,
  Download,
  Eye,
  Palette,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../data/AppStore';
import { useToast } from '../components/ui/Toast';
import { DEFAULT_CATEGORIES } from '../data/seed';
import { buildExport } from '../data/storage';
import {
  browserNotifyPermission,
  browserNotifySupported,
  requestBrowserNotifyPermission,
} from '../utils/browserNotify';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard } from '../components/ui/GlassCard';
import { NeonButton } from '../components/ui/NeonButton';
import { Field, Input, Select } from '../components/ui/Form';
import { Toggle } from '../components/ui/Toggle';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { resolvedAiConfig, settingsToAiInput } from '../ai/provider';
import type { AccentIntensity, Density } from '../types/models';

type Section = 'account' | 'appearance' | 'notifications' | 'productivity' | 'ai' | 'data' | 'privacy';

const SECTIONS: { key: Section; label: string; icon: typeof UserIcon }[] = [
  { key: 'account', label: 'Account', icon: UserIcon },
  { key: 'appearance', label: 'Appearance', icon: Palette },
  { key: 'notifications', label: 'Notifications', icon: Sparkles },
  { key: 'productivity', label: 'Productivity', icon: Target },
  { key: 'ai', label: 'AI Assistant', icon: Bot },
  { key: 'data', label: 'Data', icon: Database },
  { key: 'privacy', label: 'Privacy', icon: Shield },
];

const AVATAR_COLORS = ['#FF0011', '#FF1624', '#FF2F3C', '#00EEFF', '#8B5CF6', '#E83E8C'];

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="settings-row">
      <div className="settings-row-copy">
        <span className="settings-row-label">{label}</span>
        {hint && <span className="settings-row-hint">{hint}</span>}
      </div>
      <Toggle checked={checked} onChange={onChange} label="" />
    </div>
  );
}

function SettingsSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <GlassCard className="settings-card">
      <div className="panel-head">
        <h2 className="panel-title">{title}</h2>
        {hint && <span className="panel-sub">{hint}</span>}
      </div>
      {children}
    </GlassCard>
  );
}

export function Settings() {
  const { data, updateUser, updateSettings, addCategory, removeCategory, resetAll, startFresh, importData } = useApp();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState<Section>('account');
  const [newCategory, setNewCategory] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmFresh, setConfirmFresh] = useState(false);

  const [name, setName] = useState(data.user.name);
  const [email, setEmail] = useState(data.user.email);
  const [saving, setSaving] = useState(false);

  const s = data.settings;
  const [aiKey, setAiKey] = useState(s.aiApiKey ?? '');
  const [aiBase, setAiBase] = useState(s.aiBaseUrl ?? '');
  const [aiModel, setAiModel] = useState(s.aiModel ?? '');
  const aiStatus = resolvedAiConfig(settingsToAiInput(s));

  const saveAiConfig = () => {
    updateSettings({ aiApiKey: aiKey.trim(), aiBaseUrl: aiBase.trim(), aiModel: aiModel.trim() });
    toast.success('AI settings saved', 'The assistant will use these credentials on the next request.');
  };

  const customCategories = useMemo(
    () => data.categories.filter((c) => !DEFAULT_CATEGORIES.includes(c)),
    [data.categories],
  );

  const handleSaveAccount = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    window.setTimeout(() => {
      updateUser({ name: name.trim(), email: email.trim() || '—' });
      setSaving(false);
      toast.success('Profile updated');
    }, 300);
  };

  const handleExport = () => {
    const blob = new Blob([buildExport(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arise-x-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Export downloaded', 'Your data was exported as JSON.');
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importData(String(reader.result));
        toast.success('Import complete', 'Your data has been restored.');
      } catch (e) {
        toast.error('Import failed', e instanceof Error ? e.message : 'Invalid file.');
      }
    };
    reader.readAsText(file);
  };

  const handleAddCategory = () => {
    const name = newCategory.trim();
    if (!name) return;
    addCategory(name);
    setNewCategory('');
    toast.success('Category added', `"${name}" is now available on tasks.`);
  };

  const [permStatus, setPermStatus] = useState<ReturnType<typeof browserNotifyPermission>>(browserNotifyPermission());

  const enableBrowserNotifications = async () => {
    const result = await requestBrowserNotifyPermission();
    setPermStatus(result);
    if (result === 'granted') {
      updateSettings({ browserNotifications: true });
      toast.success('Browser notifications enabled', 'Reminders will also appear outside the app.');
    } else if (result === 'denied') {
      updateSettings({ browserNotifications: false });
      toast.error('Permission blocked', 'Your browser denied access — enable it in site settings, or keep using in-app notifications.');
    } else {
      toast.info('Unavailable', 'This browser does not support system notifications. In-app reminders still work.');
    }
  };

  const handleBrowserToggle = (v: boolean) => {
    if (v) {
      void enableBrowserNotifications();
    } else {
      updateSettings({ browserNotifications: false });
    }
  };

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Configure the system to match your discipline."
        actions={
          <div className="settings-tabs segmented" role="tablist" aria-label="Settings sections">
            {SECTIONS.map(({ key, label, icon: Ico }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={section === key}
                className={`segment${section === key ? ' segment--active' : ''}`}
                onClick={() => setSection(key)}
              >
                <Ico size={14} /> {label}
              </button>
            ))}
          </div>
        }
      />

      <div className="settings-layout">
        {section === 'account' && (
          <>
            <SettingsSection title="Account" hint="Your identity across Arise X.">
              <form className="form" onSubmit={handleSaveAccount}>
                <Field label="Display name" required>
                  <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
                </Field>
                <Field label="Email">
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
                </Field>
                <Field label="Avatar color">
                  <div className="color-picker" role="radiogroup" aria-label="Avatar color">
                    {AVATAR_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`color-option${data.user.avatarColor === c ? ' color-option--active' : ''}`}
                        style={{ background: c }}
                        onClick={() => updateUser({ avatarColor: c })}
                        aria-pressed={data.user.avatarColor === c}
                        aria-label={c}
                      />
                    ))}
                  </div>
                </Field>
                <div className="form-actions">
                  <NeonButton type="submit" disabled={!name.trim() || saving}>
                    {saving ? 'Saving…' : 'Save changes'}
                  </NeonButton>
                </div>
              </form>
            </SettingsSection>
          </>
        )}

        {section === 'appearance' && (
          <>
            <SettingsSection title="Theme" hint="Arise X ships with Obsidian & Crimson.">
              <div className="theme-preview">
                <span className="theme-swatch" style={{ background: 'linear-gradient(135deg, #ff0011, #ff2f3c)' }} />
                <div className="theme-preview-copy">
                  <span className="theme-preview-name">Dark Neon Cyber Red</span>
                  <span className="theme-preview-desc">Deep glass, dark crimson accents, cyan/violet/pink highlights.</span>
                </div>
              </div>
              <Field label="Accent intensity" hint="Adjust the strength of the neon glow.">
                <div className="segmented" role="radiogroup" aria-label="Accent intensity">
                  {(['low', 'medium', 'high'] as AccentIntensity[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={s.accentIntensity === v}
                      className={`segment${s.accentIntensity === v ? ' segment--active' : ''}`}
                      onClick={() => updateSettings({ accentIntensity: v })}
                    >
                      {v[0]!.toUpperCase() + v.slice(1)}
                    </button>
                  ))}
                </div>
              </Field>
            </SettingsSection>

            <SettingsSection title="Layout & motion">
              <Field label="Density" hint="Compact mode tightens spacing throughout the app.">
                <div className="segmented" role="radiogroup" aria-label="Density">
                  {(['comfortable', 'compact'] as Density[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={s.density === v}
                      className={`segment${s.density === v ? ' segment--active' : ''}`}
                      onClick={() => updateSettings({ density: v })}
                    >
                      {v === 'comfortable' ? 'Comfortable' : 'Compact'}
                    </button>
                  ))}
                </div>
              </Field>
              <ToggleRow
                label="Animations & transitions"
                hint="Progress animations, page transitions and hover effects."
                checked={s.animationsEnabled}
                onChange={(v) => updateSettings({ animationsEnabled: v })}
              />
              <ToggleRow
                label="Sound effects"
                hint="Soft ticks on completions and a chime when a focus session ends."
                checked={s.soundEnabled}
                onChange={(v) => updateSettings({ soundEnabled: v })}
              />
            </SettingsSection>
          </>
        )}

        {section === 'notifications' && (
          <>
            <SettingsSection title="In-app notifications" hint="Shown in the bell and the notification center.">
              <ToggleRow
                label="Notifications"
                hint="Master switch for all in-app notifications."
                checked={s.notificationsEnabled}
                onChange={(v) => updateSettings({ notificationsEnabled: v })}
              />
              <div className="settings-divider" />
              <ToggleRow
                label="Task reminders"
                hint="Fire before a task's due time."
                checked={s.notifyTaskReminders}
                onChange={(v) => updateSettings({ notifyTaskReminders: v })}
              />
              <ToggleRow
                label="Habit reminders"
                hint="At each habit's reminder time."
                checked={s.notifyHabitReminders}
                onChange={(v) => updateSettings({ notifyHabitReminders: v })}
              />
              <ToggleRow
                label="Goal deadline reminders"
                hint="Before a goal's deadline approaches."
                checked={s.notifyGoalReminders}
                onChange={(v) => updateSettings({ notifyGoalReminders: v })}
              />
              <ToggleRow
                label="Achievement unlocks"
                checked={s.notifyAchievements}
                onChange={(v) => updateSettings({ notifyAchievements: v })}
              />
              <ToggleRow
                label="Activity updates"
                hint="Mission completions, focus sessions, goal achieved."
                checked={s.notifyActivity}
                onChange={(v) => updateSettings({ notifyActivity: v })}
              />
            </SettingsSection>

            <SettingsSection title="System notifications" hint="Mirror reminders outside the app.">
              <div className="settings-row">
                <div className="settings-row-copy">
                  <span className="settings-row-label">Browser notifications</span>
                  <span className="settings-row-hint">
                    {!browserNotifySupported()
                      ? 'Not supported by this browser — in-app reminders are used instead.'
                      : permStatus === 'granted'
                        ? 'Permission granted — reminders appear even when Arise X is in the background.'
                        : permStatus === 'denied'
                          ? 'Permission blocked by your browser. Enable it in the site settings to continue.'
                          : 'Requires your permission to show reminders outside the app.'}
                  </span>
                </div>
                <Toggle
                  checked={s.browserNotifications && permStatus === 'granted'}
                  disabled={!browserNotifySupported()}
                  onChange={handleBrowserToggle}
                  label=""
                />
              </div>
              {browserNotifySupported() && permStatus !== 'granted' && (
                <NeonButton variant="secondary" size="sm" onClick={enableBrowserNotifications} disabled={permStatus === 'denied'}>
                  Enable browser notifications
                </NeonButton>
              )}
              <p className="settings-hint">
                If system notifications are unavailable, reminders always fall back to the in-app notification
                center — nothing is lost.
              </p>
            </SettingsSection>
          </>
        )}

        {section === 'productivity' && (
          <>
            <SettingsSection title="Defaults" hint="Used when creating new items.">
              <div className="form-row form-row--3">
                <Field label="Daily task goal" hint="Personal target for tasks per day.">
                  <Input
                    type="number"
                    min={0}
                    max={20}
                    value={s.dailyTaskGoal}
                    onChange={(e) => updateSettings({ dailyTaskGoal: Math.max(0, Number(e.target.value) || 0) })}
                  />
                </Field>
                <Field label="Weekly habit target" hint="Check-ins to aim for each week.">
                  <Input
                    type="number"
                    min={1}
                    max={21}
                    value={s.weeklyHabitTarget}
                    onChange={(e) => updateSettings({ weeklyHabitTarget: Math.max(1, Number(e.target.value) || 1) })}
                  />
                </Field>
                <Field label="Default focus session" hint="Used by Focus Mode.">
                  <Select value={s.defaultFocusMinutes} onChange={(e) => updateSettings({ defaultFocusMinutes: Number(e.target.value) })}>
                    <option value={15}>15 minutes</option>
                    <option value={25}>25 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={50}>50 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                  </Select>
                </Field>
              </div>
              <div className="form-row">
                <Field label="Default task XP" hint="Override the XP suggested for new tasks.">
                  <Select
                    value={s.defaultTaskXp === null ? '' : String(s.defaultTaskXp)}
                    onChange={(e) => updateSettings({ defaultTaskXp: e.target.value === '' ? null : Number(e.target.value) })}
                  >
                    <option value="">Auto (from difficulty)</option>
                    <option value="5">5 XP</option>
                    <option value="10">10 XP</option>
                    <option value="15">15 XP</option>
                    <option value="20">20 XP</option>
                    <option value="25">25 XP</option>
                    <option value="40">40 XP</option>
                  </Select>
                </Field>
                <Field label="Default habit XP" hint="Override the XP suggested for new habits.">
                  <Select
                    value={s.defaultHabitXp === null ? '' : String(s.defaultHabitXp)}
                    onChange={(e) => updateSettings({ defaultHabitXp: e.target.value === '' ? null : Number(e.target.value) })}
                  >
                    <option value="">Auto (from difficulty)</option>
                    <option value="5">5 XP</option>
                    <option value="10">10 XP</option>
                    <option value="15">15 XP</option>
                    <option value="20">20 XP</option>
                    <option value="25">25 XP</option>
                  </Select>
                </Field>
                <Field label="Week starts on" hint="Affects the calendar and weekly stats.">
                  <Select
                    value={s.weekStartsOn}
                    onChange={(e) => updateSettings({ weekStartsOn: Number(e.target.value) === 0 ? 0 : 1 })}
                  >
                    <option value={0}>Sunday</option>
                    <option value={1}>Monday</option>
                  </Select>
                </Field>
              </div>
            </SettingsSection>

            <SettingsSection title="Daily mission" hint="Which obligations count toward the +100 XP bonus.">
              <ToggleRow
                label="Include tasks"
                hint="Due-today tasks count toward the daily mission."
                checked={s.missionIncludeTasks}
                onChange={(v) => updateSettings({ missionIncludeTasks: v })}
              />
              <ToggleRow
                label="Include habits"
                hint="Scheduled habits count toward the daily mission."
                checked={s.missionIncludeHabits}
                onChange={(v) => updateSettings({ missionIncludeHabits: v })}
              />
            </SettingsSection>

            <SettingsSection title="Task categories" hint={`${data.categories.length} total`}>
              <div className="category-chips">
                {data.categories.map((c) => {
                  const isDefault = DEFAULT_CATEGORIES.includes(c);
                  return (
                    <span key={c} className="category-chip">
                      {c}
                      {!isDefault && (
                        <button
                          type="button"
                          className="category-chip-remove"
                          aria-label={`Remove category ${c}`}
                          onClick={() => {
                            removeCategory(c);
                            toast.success('Category removed', `"${c}" removed from the list.`);
                          }}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>
              <div className="category-add-row">
                <div className="input-with-suffix">
                  <Input
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="New category…"
                    maxLength={30}
                    aria-label="New category name"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                  />
                </div>
                <NeonButton size="sm" onClick={handleAddCategory} disabled={!newCategory.trim()}>
                  <Plus size={15} /> Add
                </NeonButton>
              </div>
              {customCategories.length === 0 && <p className="settings-hint">Default categories are always available.</p>}
            </SettingsSection>
          </>
        )}

        {section === 'ai' && (
          <>
            <SettingsSection title="AI Assistant" hint="Optional — the app works fully without it.">
              <div className={`ai-status${aiStatus.configured ? ' ai-status--on' : ''}`}>
                <Bot size={18} />
                <div className="ai-status-copy">
                  <span className="ai-status-title">
                    {aiStatus.configured ? 'Connected' : 'Not configured'}
                  </span>
                  <span className="ai-status-sub">
                    {!aiStatus.keySet
                      ? 'Add an API key below to enable the assistant.'
                      : `Endpoint: ${aiStatus.baseUrl} · Model: ${aiStatus.model} (${aiStatus.source === 'settings' ? 'your key' : 'environment'})`}
                  </span>
                </div>
              </div>
              <ToggleRow
                label="Enable AI assistant"
                hint="Off = the Assistant page shows a disabled state and no data is sent."
                checked={s.aiEnabled}
                onChange={(v) => updateSettings({ aiEnabled: v })}
              />
              <div className="settings-divider" />
              <div className="form">
                <Field label="API key" hint="Any OpenAI-compatible key. Stored locally on this device.">
                  <Input
                    type="password"
                    autoComplete="off"
                    value={aiKey}
                    onChange={(e) => setAiKey(e.target.value)}
                    placeholder="sk-… (leave empty to use the environment key)"
                  />
                </Field>
                <div className="form-row">
                  <Field label="Base URL" hint="Defaults to OpenAI.">
                    <Input
                      value={aiBase}
                      onChange={(e) => setAiBase(e.target.value)}
                      placeholder="https://api.openai.com/v1"
                    />
                  </Field>
                  <Field label="Model" hint="Defaults to gpt-4o-mini.">
                    <Input value={aiModel} onChange={(e) => setAiModel(e.target.value)} placeholder="gpt-4o-mini" />
                  </Field>
                </div>
                <div className="form-actions">
                  <NeonButton variant="secondary" onClick={saveAiConfig}>
                    Save AI settings
                  </NeonButton>
                </div>
              </div>
              <p className="settings-hint">
                <ShieldCheck size={13} /> The key is stored in your local data and sent only to the endpoint you
                configure. The assistant receives a sanitized summary of your activity — never your notes, email or
                notification contents.
              </p>
            </SettingsSection>
          </>
        )}

        {section === 'data' && (
          <>
            <SettingsSection title="Backup & restore" hint="JSON export / import.">
              <p className="settings-hint">
                Export a backup of everything, or import one to restore on any machine. Imports replace your
                current data.
              </p>
              <div className="settings-actions">
                <NeonButton variant="secondary" onClick={handleExport}>
                  <Download size={16} /> Export data
                </NeonButton>
                <NeonButton variant="ghost" onClick={() => fileRef.current?.click()}>
                  <Upload size={16} /> Import data
                </NeonButton>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImportFile(file);
                    e.target.value = '';
                  }}
                />
              </div>
            </SettingsSection>

            <SettingsSection title="Danger zone">
              <div className="settings-danger">
                <NeonButton variant="danger" onClick={() => setConfirmReset(true)}>
                  <RotateCcw size={16} /> Reset all data
                </NeonButton>
                <NeonButton variant="danger" onClick={() => setConfirmFresh(true)}>
                  <Sparkles size={16} /> Start fresh
                </NeonButton>
                <span className="settings-hint">Reset all data restores the sample data. Start fresh wipes everything and begins from zero.</span>
              </div>
            </SettingsSection>
          </>
        )}

        {section === 'privacy' && (
          <>
            <SettingsSection title="Your data" hint="You are in control.">
              <div className="privacy-row">
                <Eye size={18} className="privacy-row-icon" />
                <div className="privacy-row-copy">
                  <span className="privacy-row-title">Stored locally on this device</span>
                  <span className="privacy-row-desc">
                    All tasks, habits, goals, sessions and settings live in your browser's local storage. Nothing is
                    uploaded or shared with any server.
                  </span>
                </div>
              </div>
              <div className="privacy-row">
                <Shield size={18} className="privacy-row-icon" />
                <div className="privacy-row-copy">
                  <span className="privacy-row-title">No tracking</span>
                  <span className="privacy-row-desc">
                    Arise X does not collect analytics, telemetry or personal information. Export your data anytime
                    from the Data section.
                  </span>
                </div>
              </div>
              <div className="privacy-row">
                <Timer size={18} className="privacy-row-icon" />
                <div className="privacy-row-copy">
                  <span className="privacy-row-title">System notification permission</span>
                  <span className="privacy-row-desc">
                    {!browserNotifySupported()
                      ? 'This browser does not support system notifications.'
                      : permStatus === 'granted'
                        ? 'Granted — you can turn it off in the Notifications section.'
                        : permStatus === 'denied'
                          ? 'Blocked — revoke the block in your browser site settings to re-enable.'
                          : 'Not requested yet.'}
                  </span>
                </div>
              </div>
            </SettingsSection>
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all data"
        message="This wipes every task, habit, goal, session and achievement, then restores the sample data. This cannot be undone."
        confirmLabel="Reset everything"
        onConfirm={() => {
          resetAll();
          toast.success('Data reset', 'Arise X has been restored to its initial state.');
        }}
        onCancel={() => setConfirmReset(false)}
      />
      <ConfirmDialog
        open={confirmFresh}
        title="Start fresh"
        message="This wipes every task, habit, goal, session, achievement and stat and begins from zero. Your profile and settings stay. This cannot be undone."
        confirmLabel="Start from zero"
        onConfirm={() => {
          startFresh();
          toast.success('Fresh start', 'All data cleared — you are at zero. Time to build.');
        }}
        onCancel={() => setConfirmFresh(false)}
      />
    </>
  );
}
