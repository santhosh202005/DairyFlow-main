import { useCallback, useEffect, useRef, useState } from 'react';
import AppDialog, { type AppDialogOptions, type AppDialogRequest } from '../components/AppDialog';

export function useAppDialog() {
  const [request, setRequest] = useState<AppDialogRequest | null>(null);
  const pendingConfirmation = useRef<((confirmed: boolean) => void) | null>(null);

  useEffect(() => () => {
    pendingConfirmation.current?.(false);
    pendingConfirmation.current = null;
  }, []);

  const confirm = useCallback((options: AppDialogOptions) => new Promise<boolean>((resolve) => {
    pendingConfirmation.current?.(false);
    pendingConfirmation.current = resolve;
    setRequest({ ...options, mode: 'confirm' });
  }), []);

  const showAlert = useCallback((options: AppDialogOptions) => {
    pendingConfirmation.current?.(false);
    pendingConfirmation.current = null;
    setRequest({ ...options, mode: 'alert' });
  }, []);

  const close = useCallback((confirmed: boolean) => {
    const resolve = pendingConfirmation.current;
    pendingConfirmation.current = null;
    setRequest(null);
    resolve?.(confirmed);
  }, []);

  return {
    confirm,
    showAlert,
    dialog: request ? <AppDialog request={request} onClose={close} /> : null,
  };
}
