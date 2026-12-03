// Pure helper for the service worker (app/sw.ts). No imports, so the worker
// bundle stays small and the rule is testable.

// How long a page load may wait for the server's first byte before the worker
// stops waiting. Without it, a stalled connection with nothing cached leaves the
// installed app on its splash (logo) screen indefinitely. Measured TTFB is
// ~0.2s warm and ~1.1s cold (bom1), so 10s only trips on a dead or stalled link.
export const NAVIGATION_DEADLINE_MS = 10_000;

// Settles with `work` if it settles within `ms`; otherwise with whatever
// `onDeadline` returns (e.g. a cached copy), or undefined when it has none.
// A rejection of `work` before the deadline is passed through unchanged.
export function withDeadline<T>(
  work: Promise<T>,
  ms: number,
  onDeadline: () => Promise<T | undefined>,
): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<T | undefined>((resolve, reject) => {
    timer = setTimeout(() => {
      onDeadline().then(resolve, reject);
    }, ms);
  });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}
