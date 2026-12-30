import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  /** CSS color for the icon glow, e.g. 'var(--accent)'. */
  color?: string;
}

export function StatCard({ icon: Icon, label, value, sub, color = 'var(--accent)' }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="stat-icon" style={{ color, boxShadow: `0 0 18px ${color}33`, borderColor: `${color}55` }}>
        <Icon size={20} strokeWidth={1.8} />
      </div>
      <div className="stat-info">
        <span className="stat-label">{label}</span>
        <span className="stat-value">{value}</span>
        {sub && <span className="stat-sub">{sub}</span>}
      </div>
    </div>
  );
}
