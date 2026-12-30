interface ProgressBarProps {
  /** 0–100 */
  value: number;
  color?: string;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}

export function ProgressBar({ value, color, showLabel = false, size = 'md' }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={`progress ${size === 'sm' ? 'progress--sm' : ''}`}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{ width: `${clamped}%`, ...(color ? { background: color, boxShadow: `0 0 12px ${color}` } : {}) }}
        />
      </div>
      {showLabel && <span className="progress-label">{Math.round(clamped)}%</span>}
    </div>
  );
}
