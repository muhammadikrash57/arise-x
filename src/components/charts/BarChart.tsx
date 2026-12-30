export interface BarDatum {
  label: string;
  value: number;
  /** Optional secondary line under the label. */
  sub?: string;
}

interface BarChartProps {
  data: BarDatum[];
  /** Optional fixed max; otherwise derived from data. */
  max?: number;
  color?: string;
  height?: number;
  /** Show numeric value above each bar. */
  showValues?: boolean;
}

/** Pure-SVG bar chart with hover states and a subtle gridline. */
export function BarChart({
  data,
  max,
  color = 'var(--accent)',
  height = 160,
  showValues = false,
}: BarChartProps) {
  const peak = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bar-chart" style={{ height }}>
      <div className="bar-chart-rule" style={{ bottom: 0 }} />
      {data.map((d, i) => {
        const h = (d.value / peak) * 100;
        const empty = d.value === 0;
        return (
          <div key={i} className="bar-col" title={`${d.label} — ${d.value}`}>
            {showValues && <span className="bar-value">{d.value}</span>}
            <div className="bar-wrap">
              <div
                className={`bar${empty ? ' bar--empty' : ''}`}
                style={{
                  height: `${Math.max(h, 2)}%`,
                  background: empty ? 'rgba(255,255,255,0.06)' : `linear-gradient(180deg, ${color}, ${color}99)`,
                  boxShadow: empty ? 'none' : `0 0 14px ${color}44`,
                }}
              />
            </div>
            <span className="bar-label">{d.label}</span>
            {d.sub && <span className="bar-sub">{d.sub}</span>}
          </div>
        );
      })}
    </div>
  );
}
