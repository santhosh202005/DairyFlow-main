import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { ApiError, apiFetch } from '../src/api.ts';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('returns the backend message for an HTTP error without retrying a write', async () => {
  let attempts = 0;
  globalThis.fetch = async () => {
    attempts += 1;
    return new Response(JSON.stringify({ message: 'A pending request already exists.' }), {
      status: 409,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  await assert.rejects(
    apiFetch('/api/vendor-requests', { method: 'POST' }, { retries: 5, delayMs: 0 }),
    (error: unknown) => error instanceof ApiError
      && error.status === 409
      && error.message === 'A pending request already exists.',
  );
  assert.equal(attempts, 1);
});

test('retries a transient GET network failure once', async () => {
  let attempts = 0;
  globalThis.fetch = async () => {
    attempts += 1;
    if (attempts === 1) throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify({ status: 'ok' }), {
      headers: { 'Content-Type': 'application/json' },
    });
  };

  assert.deepEqual(await apiFetch('/api/health', {}, { retries: 1, delayMs: 0 }), { status: 'ok' });
  assert.equal(attempts, 2);
});

test('times out a pending request and allows its loading state to finish', async () => {
  globalThis.fetch = async (_input, init) => new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  });

  await assert.rejects(
    apiFetch('/api/vendor-requests', { method: 'POST' }, { timeoutMs: 10 }),
    /timed out after 1 seconds/,
  );
});
