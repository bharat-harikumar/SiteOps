import { isQueuedReply } from '@/lib/pwa/outbox';
import { dropKeptAnswers } from '@/lib/pwa/userCaches';

export type ClientResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      kind: 'endpoint_unavailable' | 'api_error' | 'network_error';
      message: string;
      // Stable error code from the API envelope (ERROR_CODES). Use this — not
      // `message` — to drive user-facing copy via notifyError().
      code?: string;
      endpoint: string;
      method: string;
      status?: number;
      details?: unknown;
    };

type FetchLike = typeof fetch;

function getMethod(init?: RequestInit) {
  return (init?.method ?? 'GET').toUpperCase();
}

/** JSON that ended early, or was none. */
const UNREADABLE = Symbol('unreadable');

async function readResponseBody(response: Response) {
  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      return await response.json();
    } catch {
      return UNREADABLE;
    }
  }

  try {
    const text = await response.text();
    return text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

function extractApiMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') {
    return fallback;
  }

  const maybeError = payload as { error?: { message?: unknown }; message?: unknown };
  if (typeof maybeError.error?.message === 'string' && maybeError.error.message.trim()) {
    return maybeError.error.message;
  }
  if (typeof maybeError.message === 'string' && maybeError.message.trim()) {
    return maybeError.message;
  }

  return fallback;
}

function extractApiDetails(payload: unknown) {
  if (!payload || typeof payload !== 'object') return undefined;
  const maybeError = payload as { error?: { details?: unknown } };
  return maybeError.error?.details;
}

function extractApiCode(payload: unknown) {
  if (!payload || typeof payload !== 'object') return undefined;
  const maybeError = payload as { error?: { code?: unknown } };
  return typeof maybeError.error?.code === 'string' ? maybeError.error.code : undefined;
}

// Upper bound for one request, headers AND body. Without it a stalled mobile
// connection (signal drops mid-request) leaves fetch pending for minutes and the
// form stuck on "Saving…". Server-side write ceilings (lib/db/guard.ts) are
// lower, so a slow-but-alive server answers before this fires.
export const REQUEST_TIMEOUT_MS = 30_000;

export async function requestJson<T>(
  endpoint: string,
  init: RequestInit = {},
  fetchImpl: FetchLike = fetch,
  cacheMode?: RequestCache
): Promise<ClientResult<T>> {
  const method = getMethod(init);
  const resolvedCacheMode = cacheMode ?? init.cache ?? (method === "GET" ? "no-store" : "default");

  // One controller carries both the caller's abort and our time limit (no
  // AbortSignal.any: older Android WebViews / iOS < 17.4 lack it).
  const controller = new AbortController();
  const callerSignal = init.signal ?? undefined;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const onCallerAbort = () => controller.abort();
  if (callerSignal?.aborted) controller.abort();
  else callerSignal?.addEventListener('abort', onCallerAbort, { once: true });

  const timeoutResult = (): ClientResult<T> => ({
    ok: false,
    kind: 'network_error',
    code: 'TIMEOUT',
    message: 'Request timed out',
    endpoint,
    method,
  });

  let response: Response;
  let payload: unknown;
  try {
    try {
      response = await fetchImpl(endpoint, {
        cache: resolvedCacheMode,
        ...init,
        signal: controller.signal,
      });
    } catch (cause: any) {
      if (timedOut) return timeoutResult();
      // Caller-driven AbortController cancellations must not surface as errors.
      const isAbort =
        cause?.name === 'AbortError' || callerSignal?.aborted === true;
      return {
        ok: false,
        kind: 'network_error',
        message: isAbort ? 'Request aborted' : cause?.message ?? 'Unable to reach the server',
        endpoint,
        method,
      };
    }

    payload = await readResponseBody(response);
    // A body cut off by the limit or a caller abort reads as null; never report
    // that as a success with no data.
    if (timedOut) return timeoutResult();
    if (controller.signal.aborted) {
      return { ok: false, kind: 'network_error', message: 'Request aborted', endpoint, method };
    }
    if (payload === UNREADABLE) {
      // A page cannot draw itself from half an answer. A save is different: the
      // server had already accepted it.
      if (method === 'GET' && response.ok) {
        return { ok: false, kind: 'network_error', message: 'The answer was cut off', endpoint, method };
      }
      payload = null;
    }
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', onCallerAbort);
  }

  if (
    (response.status === 404 || response.status === 405) &&
    extractApiCode(payload) !== 'NOT_FOUND'
  ) {
    return {
      ok: false,
      kind: 'endpoint_unavailable',
      message: `The ${method} ${endpoint} endpoint is unavailable`,
      endpoint,
      method,
      status: response.status,
      details: extractApiDetails(payload),
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      kind: 'api_error',
      message: extractApiMessage(payload, `Request failed with status ${response.status}`),
      code: extractApiCode(payload),
      endpoint,
      method,
      status: response.status,
      details: extractApiDetails(payload) ?? payload,
    };
  }

  if (
    payload &&
    typeof payload === 'object' &&
    'success' in payload &&
    (payload as { success?: unknown }).success === false
  ) {
    return {
      ok: false,
      kind: 'api_error',
      message: extractApiMessage(payload, 'Request failed'),
      code: extractApiCode(payload),
      endpoint,
      method,
      status: response.status,
      details: extractApiDetails(payload),
    };
  }

  // A finished save, not one the worker kept for later or a check for similar names.
  const saved = method !== 'GET' && !endpoint.endsWith('/similar');
  if (saved && !isQueuedReply((payload as { data?: unknown } | null)?.data)) await dropKeptAnswers();

  if (
    payload &&
    typeof payload === 'object' &&
    'success' in payload &&
    (payload as { success?: unknown }).success === true &&
    'data' in payload
  ) {
    return {
      ok: true,
      data: (payload as { data: T }).data,
    };
  }

  return {
    ok: true,
    data: payload as T,
  };
}
