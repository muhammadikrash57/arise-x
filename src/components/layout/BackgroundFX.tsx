/** Fixed ambient background: faint grid + slow floating particles. */

const PARTICLES = [
  { left: '8%', top: '18%', size: 3, delay: 0, duration: 22, color: 'var(--accent)' },
  { left: '22%', top: '64%', size: 2, delay: 4, duration: 26, color: 'var(--cyan)' },
  { left: '38%', top: '30%', size: 2, delay: 8, duration: 24, color: 'var(--violet)' },
  { left: '55%', top: '78%', size: 3, delay: 2, duration: 28, color: 'var(--accent-2)' },
  { left: '68%', top: '22%', size: 2, delay: 6, duration: 21, color: 'var(--cyan)' },
  { left: '82%', top: '55%', size: 3, delay: 10, duration: 25, color: 'var(--violet)' },
  { left: '92%', top: '14%', size: 2, delay: 12, duration: 23, color: 'var(--accent)' },
  { left: '47%', top: '88%', size: 2, delay: 14, duration: 27, color: 'var(--cyan)' },
  { left: '12%', top: '86%', size: 2, delay: 16, duration: 29, color: 'var(--violet)' },
  { left: '74%', top: '92%', size: 3, delay: 5, duration: 30, color: 'var(--accent)' },
];

export function BackgroundFX() {
  return (
    <div className="bg-fx" aria-hidden="true">
      <div className="bg-fx-grid" />
      <div className="bg-fx-glow bg-fx-glow--red" />
      <div className="bg-fx-glow bg-fx-glow--cyan" />
      <div className="bg-fx-glow bg-fx-glow--violet" />
      <div className="bg-fx-particles">
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            className="bg-fx-particle"
            style={
              {
                left: p.left,
                top: p.top,
                width: p.size,
                height: p.size,
                background: p.color,
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.duration}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
