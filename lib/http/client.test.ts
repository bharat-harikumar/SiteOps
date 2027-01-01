import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { REQUEST_TIMEOUT_MS, requestJson } from '@/lib/http/client';
import { QUEUED_REPLY } from '@/lib/pwa/outbox';
import { API_CACHE } from '@/lib/pwa/userCaches';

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

describe("answers kept for a weak signal", () => {
  // The offline worker falls back to a kept answer on a weak signal. After a save
  // those answers are from before it, so they must be gone when the page reads on.
  const drop = vi.fn(async () => true);
  beforeEach(() => vi.stubGlobal("caches", { delete: drop }));
  afterEach(() => {
    vi.unstubAllGlobals();
    drop.mockReset().mockResolvedValue(true);
  });

  const answer = (status: number, body: unknown = { success: status < 400, data: {} }) => async () => Response.json(body, { status });

  it.each(["POST", "PATCH", "PUT", "DELETE"])("a finished %s drops the kept answers", async (method) => {
    await requestJson("/api/entries/labour", { method }, answer(200));
    expect(drop).toHaveBeenCalledWith(API_CACHE);
  });

  it("reading, a refused save and a similar-name check drop nothing", async () => {
    await requestJson("/api/dashboard", {}, answer(200));
    await requestJson("/api/entries/labour", { method: "POST" }, answer(400));
    await requestJson("/api/forms/categories/similar", { method: "POST" }, answer(200));
    expect(drop).not.toHaveBeenCalled();
  });

  it("a save kept on the phone drops nothing: without signal those answers are all there is", async () => {
    await requestJson("/api/entries/labour", { method: "POST" }, answer(202, QUEUED_REPLY));
    expect(drop).not.toHaveBeenCalled();
  });

  it("a browser that refuses to open its cache does not turn a save into an error", async () => {
    drop.mockRejectedValue(new Error("SecurityError"));
    expect((await requestJson("/api/entries/labour", { method: "POST" }, answer(200))).ok).toBe(true);
  });
});
