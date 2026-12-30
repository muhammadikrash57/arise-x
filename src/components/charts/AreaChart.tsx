import { useId } from 'react';

interface AreaChartProps {
  data: { label: string; value: number }[];
  color?: string;
  height?: number;
}

/** Pure-SVG area/line chart with a soft gradient fill. */
export function AreaChart({ data, color = 'var(--cyan)', height = 160 }: AreaChartProps) {
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const w = 600;
  const h = 160;
  const pad = 8;
  const max = Math.max(1, ...data.map((d) => d.value));
  const stepX = data.length > 1 ? (w - pad * 2) / (data.length - 1) : 0;

  const points = data.map((d, i) => {
    const x = pad + i * stepX;
    const y = h - pad - (d.value / max) * (h - pad * 2);
    return { x, y, ...d };
  });

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const area = `${line} L${points.length ? points[points.length - 1]!.x : pad},${h - pad} L${pad},${h - pad} Z`;

  return (
    <div className="area-chart" style={{ height }}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Trend chart">
        <defs>
          <linearGradient id={`area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.35" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#area-${gradientId})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="var(--bg)" stroke={color} strokeWidth="2">
            <title>{`${p.label} — ${p.value}`}</title>
          </circle>
        ))}
      </svg>
      <div className="area-chart-labels">
        {data.map((d, i) => (
          <span key={i}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}
