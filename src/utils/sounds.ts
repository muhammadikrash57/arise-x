/**
 * Subtle UI sound effects generated with WebAudio — no audio files needed.
 * Sounds only play after a user gesture (browser autoplay policy), which
 * matches every call site (completion clicks, focus end).
 */

let enabled = true;

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, delay: number, duration: number, volume = 0.07, type: OscillatorType = 'sine'): void {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

/** Soft high tick for task/habit completions. */
export function playTick(): void {
  if (!enabled) return;
  try {
    tone(880, 0, 0.09, 0.06);
  } catch {
    /* audio unavailable — ignore */
  }
}

/** Two-note chime for focus sessions (and level-ups). */
export function playChime(): void {
  if (!enabled) return;
  try {
    tone(660, 0, 0.22, 0.06);
    tone(990, 0.12, 0.32, 0.05);
  } catch {
    /* audio unavailable — ignore */
  }
}
