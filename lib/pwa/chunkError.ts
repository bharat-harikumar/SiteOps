// After an update, a page opened before it may ask for a file that is gone.

const GONE = /ChunkLoadError|Loading (CSS )?chunk .+ failed|dynamically imported module|Importing a module script failed/i;

export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === "ChunkLoadError" || GONE.test(error.message);
}

const KEY = "siteops:chunk-reload";
const AGAIN_AFTER_MS = 30_000;

/** True once; not again within 30 seconds, nor when that cannot be remembered, so it can never loop. */
export function shouldReloadOnce(storage: Pick<Storage, "getItem" | "setItem">, now: number): boolean {
  try {
    const last = Number(storage.getItem(KEY) ?? 0);
    if (now - last < AGAIN_AFTER_MS) return false;
    storage.setItem(KEY, String(now));
    return true;
  } catch {
    return false;
  }
}
