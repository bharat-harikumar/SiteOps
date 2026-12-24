import { afterEach, describe, expect, it, vi } from 'vitest';

import { REQUEST_TIMEOUT_MS, requestJson } from '@/lib/http/client';

describe('requestJson', () => {
  it('marks a 404 endpoint as unavailable', async () => {
    const result = await requestJson('/api/sites', {}, async () => {
      return new Response('', { status: 404 });
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.kind).toBe('endpoint_unavailable');
      expect(result.endpoint).toBe('/api/sites');
      expect(result.status).toBe(404);
    }
  });

  it('keeps a 404 api not-found response as an api_error', async () => {
    const result = await requestJson('/api/sites/does-not-exist', {}, async () => {
      return Response.json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Site not found' },
      }, { status: 404 });
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.kind).toBe('api_error');
      expect(result.message).toBe('Site not found');
    }
  });

  it('maps a failed api envelope to api_error', async () => {
    const result = await requestJson('/api/notifications', {}, async () => {
      return Response.json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Bad request' },
      }, { status: 400 });
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.kind).toBe('api_error');
      expect(result.message).toBe('Bad request');
    }
  });

  it('marks thrown fetch failures as network_error', async () => {
    const result = await requestJson('/api/profile', {}, async () => {
      throw new TypeError('fetch failed');
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.kind).toBe('network_error');
      expect(result.endpoint).toBe('/api/profile');
    }
  });

  describe('time limit', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    // A fetch that never settles until its signal aborts — what a stalled mobile
    // connection looks like to the page.
    const hangingFetch = (seen: { signal?: AbortSignal }) =>
      ((_url: RequestInfo | URL, init?: RequestInit) => {
        seen.signal = init?.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          // Like real fetch: an already-aborted signal rejects at once.
          if (init?.signal?.aborted) reject(new DOMException('aborted', 'AbortError'));
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        });
      }) as typeof fetch;

    it('gives up after REQUEST_TIMEOUT_MS with a TIMEOUT network error', async () => {
      vi.useFakeTimers();
      const seen: { signal?: AbortSignal } = {};
      const pending = requestJson('/api/entries/labour', { method: 'POST' }, hangingFetch(seen));
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      const result = await pending;
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.kind).toBe('network_error');
        expect(result.code).toBe('TIMEOUT');
      }
      expect(seen.signal?.aborted).toBe(true); // the request itself is cancelled
    });

    it('does not time out a request that answers in time', async () => {
      vi.useFakeTimers();
      const result = await requestJson('/api/sites', {}, async () =>
        Response.json({ success: true, data: [1] }),
      );
      expect(result).toEqual({ ok: true, data: [1] });
      expect(vi.getTimerCount()).toBe(0); // timer cleared, nothing left running
    });

    it('still reports a caller abort as "Request aborted", not a timeout', async () => {
      const controller = new AbortController();
      const pending = requestJson('/api/search', { signal: controller.signal }, hangingFetch({}));
      controller.abort();
      const result = await pending;
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.message).toBe('Request aborted');
        expect(result.code).toBeUndefined();
      }
    });

    it('honours a signal that was already aborted', async () => {
      const controller = new AbortController();
      controller.abort();
      const result = await requestJson('/api/search', { signal: controller.signal }, hangingFetch({}));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).toBe('Request aborted');
    });

    it('times out a response whose body stalls instead of reporting success with no data', async () => {
      vi.useFakeTimers();
      const stalledBody = ((_url: RequestInfo | URL, init?: RequestInit) =>
        Promise.resolve(
          new Response(
            new ReadableStream({
              start(controller) {
                init?.signal?.addEventListener('abort', () =>
                  controller.error(new DOMException('aborted', 'AbortError')),
                );
              },
            }),
            { status: 201, headers: { 'content-type': 'application/json' } },
          ),
        )) as typeof fetch;
      const pending = requestJson('/api/entries/labour', { method: 'POST' }, stalledBody);
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      const result = await pending;
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe('TIMEOUT');
    });

    describe('an answer cut off by a lost signal', () => {
      const cutOff = (async () =>
        new Response('{"success":true,"da', { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch;

      it('is a failed load, so no page draws itself from nothing', async () => {
        const result = await requestJson('/api/tools/dashboard', {}, cutOff);
        expect(result).toMatchObject({ ok: false, kind: 'network_error' });
      });

      it('is still a finished save, since the server had already said yes', async () => {
        expect(await requestJson('/api/entries/labour', { method: 'POST' }, cutOff)).toEqual({ ok: true, data: null });
      });
    });
  });
});
