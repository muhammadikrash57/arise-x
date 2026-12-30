import { AlertTriangle } from 'lucide-react';
import { NeonButton } from './NeonButton';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'An unexpected error occurred.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="error-state" role="alert">
      <div className="error-icon">
        <AlertTriangle size={28} />
      </div>
      <h3 className="error-title">{title}</h3>
      <p className="error-message">{message}</p>
      {onRetry && (
        <NeonButton variant="secondary" onClick={onRetry}>
          Try again
        </NeonButton>
      )}
    </div>
  );
}
