export type ApiRetryOptions = {
  retries?: number;
  delayMs?: number;
  retryOnStatus?: number[];
  timeoutMs?: number;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function sleepMs(ms: number) {
  return sleep(ms);
}

function buildHeaders(base?: HeadersInit, extra?: Record<string, string>) {
  const headers = new Headers(base);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  }
  return headers;
}

async function responseError(response: Response) {
  const responseText = await response.text();
  let message = '';

  if (responseText) {
    try {
      const body = JSON.parse(responseText);
      if (typeof body?.message === 'string') message = body.message;
      else if (typeof body?.error === 'string') message = body.error;
      else if (typeof body?.details === 'string') message = body.details;
    } catch {
      message = responseText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500);
    }
  }

  if (!message) {
    message = `Request failed with HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}.`;
  }
  return new ApiError(message, response.status);
}

function normalizeRequestError(error: unknown, timedOut: boolean, timeoutMs: number, canRetry: boolean) {
  if (timedOut) {
    const retryGuidance = canRetry
      ? 'Check your connection and try again.'
      : 'The operation may have completed; verify its status before retrying.';
    return new ApiError(`The request timed out after ${Math.ceil(timeoutMs / 1000)} seconds. ${retryGuidance}`);
  }
  if (error instanceof TypeError) {
    return new ApiError('Could not reach the DairyFlow server. Check your connection and try again.');
  }
  if (error instanceof Error) return error;
  return new ApiError(String(error));
}

export async function apiFetch<T = any>(
  input: RequestInfo | URL,
  init: RequestInit = {},
  opts: ApiRetryOptions = {},
): Promise<T> {
  const method = (init.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const canRetry = ['GET', 'HEAD', 'OPTIONS'].includes(method);
  const retries = canRetry ? Math.max(0, opts.retries ?? 1) : 0;
  const delayMs = opts.delayMs ?? 500;
  const retryOnStatus = opts.retryOnStatus ?? [408, 425, 429, 500, 502, 503, 504];
  const timeoutMs = Math.max(1, opts.timeoutMs ?? 15_000);
  const callerSignal = init.signal ?? (input instanceof Request ? input.signal : undefined);
  let lastError: Error = new ApiError('The request could not be completed.');

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    let timedOut = false;
    let retry = false;
    const abortFromCaller = () => controller.abort(callerSignal?.reason);
    if (callerSignal?.aborted) {
      controller.abort(callerSignal.reason);
    } else {
      callerSignal?.addEventListener('abort', abortFromCaller, { once: true });
    }
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetch(input, {
        ...init,
        headers: buildHeaders(init.headers),
        signal: controller.signal,
      });

      if (response.ok) {
        try {
          return (await response.json()) as T;
        } catch (error) {
          if (error instanceof SyntaxError) {
            throw new ApiError('The server returned an invalid JSON response.', response.status);
          }
          throw error;
        }
      }

      const error = await responseError(response);
      if (canRetry && attempt < retries && retryOnStatus.includes(response.status)) {
        lastError = error;
        retry = true;
      } else {
        throw error;
      }
    } catch (error) {
      if (error instanceof ApiError) {
        lastError = error;
        retry = canRetry && attempt < retries && error.status !== undefined && retryOnStatus.includes(error.status);
      } else {
        lastError = normalizeRequestError(error, timedOut, timeoutMs, canRetry);
        retry = canRetry && attempt < retries && !callerSignal?.aborted && (timedOut || error instanceof TypeError);
      }
    } finally {
      clearTimeout(timeout);
      callerSignal?.removeEventListener('abort', abortFromCaller);
    }

    if (!retry) throw lastError;
    if (delayMs > 0) await sleep(delayMs * 2 ** attempt);
  }

  throw lastError;
}
