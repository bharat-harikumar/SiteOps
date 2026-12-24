// The page's side of the outbox: asks the service worker, which owns it.
import { OUTBOX_COUNT, OUTBOX_DISMISS, OUTBOX_SEND, type OutboxState } from "./outbox";

async function worker(): Promise<ServiceWorker | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.controller ?? (await navigator.serviceWorker.getRegistration())?.active ?? null;
}

/** Send what is waiting. The worker answers every open page with an OUTBOX_STATE. */
export async function sendWaiting(): Promise<void> {
  (await worker())?.postMessage({ type: OUTBOX_SEND });
}

export async function dismissNotice(id: string): Promise<void> {
  (await worker())?.postMessage({ type: OUTBOX_DISMISS, id });
}

/** How many entries of the signed-in person wait on this phone. 0 when the worker does not answer. */
export async function countWaiting(): Promise<number> {
  const target = await worker();
  if (!target) return 0;
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    const timer = setTimeout(() => resolve(0), 1500);
    port1.onmessage = (event: MessageEvent<OutboxState>) => {
      clearTimeout(timer);
      resolve(event.data.waiting);
    };
    target.postMessage({ type: OUTBOX_COUNT }, [port2]);
  });
}
