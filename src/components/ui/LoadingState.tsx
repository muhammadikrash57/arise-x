interface LoadingStateProps {
  label?: string;
  full?: boolean;
}

export function LoadingState({ label = 'Loading…', full = false }: LoadingStateProps) {
  return (
    <div className={`loading-state${full ? ' loading-state--full' : ''}`} role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="loading-label">{label}</span>
    </div>
  );
}
