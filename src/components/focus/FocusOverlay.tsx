import { Check, Pause, Play, Square, X } from 'lucide-react';
import { ProgressRing } from '../ui/ProgressRing';

export type FocusPhase = 'running' | 'paused' | 'done';

interface FocusOverlayProps {
  phase: FocusPhase;
  label: string;
  secondsLeft: number;
  totalSeconds: number;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onCancel: () => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Minimal, distraction-free fullscreen timer. Everything else in the app is
 * hidden behind it so the current activity gets the whole screen.
 */
export function FocusOverlay({
  phase,
  label,
  secondsLeft,
  totalSeconds,
  onPause,
  onResume,
  onFinish,
  onCancel,
}: FocusOverlayProps) {
  const pct = totalSeconds > 0 ? ((totalSeconds - secondsLeft) / totalSeconds) * 100 : 0;

  if (phase === 'done') {
    return (
      <div className="focus-overlay focus-overlay--done" role="dialog" aria-label="Session complete">
        <div className="focus-done">
          <span className="focus-done-ring">
            <Check size={40} strokeWidth={2.5} />
          </span>
          <h2 className="focus-done-title">Session complete</h2>
          <p className="focus-done-sub">Deep work logged. XP banked.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="focus-overlay" role="dialog" aria-label={`Focus session — ${label}`}>
      <div className="focus-overlay-inner">
        <span className="focus-overlay-kicker">DEEP WORK</span>
        <h2 className="focus-overlay-label">{label}</h2>

        <div className="focus-overlay-timer">
          <ProgressRing value={pct} size={240} stroke={8} color="var(--accent)">
            <span className="focus-overlay-time">{formatTime(secondsLeft)}</span>
            <span className="focus-overlay-pct">{Math.round(pct)}%</span>
          </ProgressRing>
        </div>

        <div className="focus-overlay-controls">
          {phase === 'running' ? (
            <button type="button" className="focus-ctl" onClick={onPause} aria-label="Pause session">
              <Pause size={22} />
            </button>
          ) : (
            <button type="button" className="focus-ctl focus-ctl--primary" onClick={onResume} aria-label="Resume session">
              <Play size={22} />
            </button>
          )}
          <button type="button" className="focus-ctl focus-ctl--finish" onClick={onFinish} aria-label="Finish session early">
            <Square size={18} /> Finish
          </button>
          <button type="button" className="focus-ctl focus-ctl--cancel" onClick={onCancel} aria-label="Cancel session">
            <X size={20} />
          </button>
        </div>
        {phase === 'paused' && <p className="focus-overlay-note">Paused — take a breath, then continue.</p>}
      </div>
    </div>
  );
}
