import React, { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'amber';
  dialogTestId?: string;
  confirmTestId?: string;
  cancelTestId?: string;
  titleId?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Shared confirmation modal built on the Pukar design-system classes
 * with Escape-key dismissal and proper dialog ARIA semantics.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  dialogTestId,
  confirmTestId,
  cancelTestId,
  titleId = 'confirm-dialog-title',
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid={dialogTestId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
    >
      <div
        className={`pukar-panel p-6 max-w-md w-full flex flex-col gap-4 text-slate-100 ${
          isDanger ? 'border-red-800/80' : 'border-amber-600/70'
        }`}
      >
        <div className={`flex items-center gap-3 ${isDanger ? 'text-red-400' : 'text-amber-400'}`}>
          <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
          <h3 id={titleId} className="text-lg font-black tracking-tight">
            {title}
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          {description}
        </p>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            data-testid={cancelTestId}
            onClick={onCancel}
            className="pukar-btn-secondary pukar-btn-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            data-testid={confirmTestId}
            onClick={onConfirm}
            className={isDanger ? 'pukar-btn-danger pukar-btn-sm' : 'pukar-btn-amber pukar-btn-sm'}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
