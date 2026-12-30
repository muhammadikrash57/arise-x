import type { ReactNode } from 'react';

export type BadgeTone = 'red' | 'cyan' | 'violet' | 'green' | 'amber' | 'dim' | 'critical';

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
}

export function Badge({ children, tone = 'dim' }: BadgeProps) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
