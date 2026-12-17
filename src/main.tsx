import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { LanguageProvider } from './i18n';

// ── API Base URL Interceptor ───────────────────────────────────────────────
// Use a deployed backend in native apps and on the hosted site. Only use localhost
// when running the app in a standard local dev environment.
const getApiBaseUrl = () => {
  const override = import.meta.env.VITE_API_BASE_URL;
  if (override) return override.replace(/\/$/, '');

  if (typeof window === 'undefined') return 'https://dairyflow-main.onrender.com';

  const isNativeApp = !!(window as any).Capacitor || window.location.protocol === 'capacitor:' || window.location.protocol === 'file:';
  const isLocalDevHost = window.location.protocol === 'http:'
    && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (isLocalDevHost && !isNativeApp) return 'http://localhost:3000';
  return 'https://dairyflow-main.onrender.com';
};

const API_BASE_URL = getApiBaseUrl();
const API_TIMEOUT_MS = 60_000;
const originalFetch = window.fetch;
window.fetch = async function (input: RequestInfo | URL, init?: RequestInit) {
  let url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;

  const isLocalApi = url.startsWith('/api/') ||
                     url.startsWith('http://localhost/api/') ||
                     url.startsWith('https://localhost/api/') ||
                     url.startsWith('capacitor://localhost/api/');

  if (isLocalApi) {
    const path = url.substring(url.indexOf('/api/'));
    url = `${API_BASE_URL}${path}`;
  }

  let requestInput: RequestInfo | URL = input;
  if (typeof input !== 'string' && !(input instanceof URL)) {
    requestInput = new Request(url, input);
  } else {
    requestInput = url;
  }

  const isApiRequest = url.includes('/api/');
  if (!isApiRequest) return originalFetch(requestInput, init);

  const callerSignal = init?.signal ?? (requestInput instanceof Request ? requestInput.signal : undefined);
  const method = (init?.method || (requestInput instanceof Request ? requestInput.method : 'GET')).toUpperCase();
  const isReadOnlyRequest = ['GET', 'HEAD', 'OPTIONS'].includes(method);
  const controller = new AbortController();
  let timedOut = false;
  const abortFromCaller = () => controller.abort(callerSignal?.reason);
  if (callerSignal?.aborted) controller.abort(callerSignal.reason);
  else callerSignal?.addEventListener('abort', abortFromCaller, { once: true });

  const timeout = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, API_TIMEOUT_MS);

  try {
    const response = await originalFetch(requestInput, { ...init, signal: controller.signal });
    if (response.ok) {
      window.dispatchEvent(new Event('dairyflow:backend-restored'));
    } else if (response.status >= 500) {
      window.dispatchEvent(new Event('dairyflow:backend-unreachable'));
    }
    return response;
  } catch (error) {
    window.dispatchEvent(new Event('dairyflow:backend-unreachable'));
    if (timedOut) {
      const message = isReadOnlyRequest
        ? 'The DairyFlow server did not respond within 60 seconds. Check your connection and try again.'
        : 'The request timed out before the server confirmed the result. The operation may have completed; verify its status before retrying.';
      throw new DOMException(message, 'TimeoutError');
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
    callerSignal?.removeEventListener('abort', abortFromCaller);
  }
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>,
);

// ── Register Service Worker (PWA) ─────────────────────────────────────────────
const SW_VERSION = 'v4';
const isNativeApp = !!(window as any).Capacitor
  || window.location.protocol === 'capacitor:'
  || window.location.protocol === 'file:';

if ('serviceWorker' in navigator && !isNativeApp) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`/sw.js?${SW_VERSION}`, { updateViaCache: 'none' })
      .catch((error) => console.warn('[PWA] Service worker registration failed:', error));
  });
}
