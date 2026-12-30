import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { NeonButton } from './NeonButton';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirmation gate for destructive or irreversible actions. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <NeonButton variant="ghost" onClick={onCancel}>
            {cancelLabel}
          </NeonButton>
          <NeonButton
            variant="danger"
            onClick={() => {
              onConfirm();
              onCancel();
            }}
          >
            {confirmLabel}
          </NeonButton>
        </>
      }
    >
      <div className="confirm-body">
        <div className="confirm-icon">
          <AlertTriangle size={22} />
        </div>
        <p className="confirm-message">{message}</p>
      </div>
    </Modal>
  );
}
