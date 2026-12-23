import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export interface DialogRequest {
  kind: 'confirm' | 'prompt';
  title: string;
  message?: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: (value?: string) => void;
}

interface ConfirmDialogModalProps {
  dialog: DialogRequest | null;
  onClose: () => void;
}

export const ConfirmDialogModal: React.FC<ConfirmDialogModalProps> = ({
  dialog,
  onClose,
}) => {
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!dialog) return;
    setInputValue(dialog.initialValue ?? '');
    if (dialog.kind === 'prompt') {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, onClose]);

  if (!dialog) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (dialog.kind === 'prompt') {
      const trimmed = inputValue.trim();
      if (!trimmed) return;
      dialog.onConfirm(trimmed);
    } else {
      dialog.onConfirm();
    }
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card confirm-dialog-card"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3>{dialog.title}</h3>
          <button
            type="button"
            className="icon-close"
            onClick={onClose}
            aria-label="Закрыть"
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="confirm-dialog-body">
          {dialog.message && <p className="confirm-dialog-msg">{dialog.message}</p>}

          {dialog.kind === 'prompt' && (
            <input
              ref={inputRef}
              type="text"
              className="confirm-dialog-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={dialog.placeholder ?? 'Введите значение...'}
              required
            />
          )}

          <div className="modal-footer">
            <button type="button" className="btn-ghost" onClick={onClose}>
              {dialog.cancelLabel ?? 'Отмена'}
            </button>
            <button
              type="submit"
              className={`btn-primary ${dialog.danger ? 'confirm-danger-btn' : ''}`}
            >
              {dialog.confirmLabel ?? 'Подтвердить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
