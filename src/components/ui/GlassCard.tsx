import type { HTMLAttributes, ReactNode } from 'react';

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /** Enables hover glow treatment. */
  hover?: boolean;
  padded?: boolean;
}

export function GlassCard({ children, hover = false, padded = true, className = '', ...rest }: GlassCardProps) {
  const classes = ['glass', hover ? 'glass--hover' : '', padded ? 'glass--padded' : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
