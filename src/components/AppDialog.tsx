import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Info } from 'lucide-react';

export interface AppDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

export type AppDialogRequest = AppDialogOptions & {
  mode: 'confirm' | 'alert';
};

interface AppDialogProps {
  request: AppDialogRequest;
  onClose: (confirmed: boolean) => void;
}

export default function AppDialog({ request, onClose }: AppDialogProps) {
  const titleId = useId();
  const messageId = useId();
  const actionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    actionRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center bg-slate-950/55 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose(false);
      }}
    >
      <div
        role={request.mode === 'confirm' ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start gap-3 p-5 sm:p-6">
          <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            request.tone === 'danger'
              ? 'bg-rose-50 text-rose-600'
              : 'bg-emerald-50 text-emerald-700'
          }`}>
            {request.tone === 'danger' ? <AlertTriangle size={20} /> : <Info size={20} />}
          </div>
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-bold text-slate-900">{request.title}</h2>
            <p id={messageId} className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
              {request.message}
            </p>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 p-4 sm:flex-row sm:justify-end">
          {request.mode === 'confirm' && (
            <button
              type="button"
              onClick={() => onClose(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-100"
            >
              {request.cancelLabel || 'Cancel'}
            </button>
          )}
          <button
            ref={actionRef}
            type="button"
            onClick={() => onClose(request.mode === 'confirm')}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-colors ${
              request.tone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {request.confirmLabel || (request.mode === 'alert' ? 'OK' : 'Confirm')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
