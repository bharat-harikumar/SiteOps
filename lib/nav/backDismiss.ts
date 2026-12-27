import { overlayDepth, popOverlayEntry, pushOverlayEntry, type HistoryLike } from "./overlayHistory";

type WindowLike = {
  history: HistoryLike;
  addEventListener(type: "popstate", listener: () => void): void;
  removeEventListener(type: "popstate", listener: () => void): void;
};

// A detach's history pop waits one tick. React Strict Mode mounts effects as
// attach → detach → attach; an immediate history.back() there fired a popstate
// after the re-attach and closed a dialog that had just mounted open. A
// re-attach inside that tick cancels the pop and keeps the existing sentinel.
let pendingPop: ReturnType<typeof setTimeout> | null = null;

// Wires one open overlay to the back gesture. onClose is read through a getter
// at popstate time, so a re-render with a new inline onClose never needs a
// re-attach (which would pop history and close the overlay). Returns the detach.
export function attachBackDismiss(
  win: WindowLike,
  getOnClose: () => (() => void) | undefined,
  isNavigating: () => boolean,
): () => void {
  let depth: number;
  if (pendingPop !== null) {
    clearTimeout(pendingPop);
    pendingPop = null;
    depth = overlayDepth(win.history);
  } else {
    depth = pushOverlayEntry(win.history);
  }

  // Every open overlay hears every popstate, including the one a picker inside
  // it causes by closing. Only the overlays whose entry is gone may close.
  const handlePopState = () => {
    if (overlayDepth(win.history) < depth) getOnClose()?.();
  };
  win.addEventListener("popstate", handlePopState);

  return () => {
    win.removeEventListener("popstate", handlePopState);
    if (isNavigating()) return;
    pendingPop = setTimeout(() => {
      pendingPop = null;
      popOverlayEntry(win.history, depth);
    }, 0);
  };
}

const GIVE_UP_MS = 400;

/**
 * Runs `then` once an overlay that is closing now has left the history. A
 * router.replace() before that is undone: the overlay's own history.back()
 * returns to the address from before it opened.
 */
export function afterDismiss(win: Pick<WindowLike, "addEventListener" | "removeEventListener">, then: () => void): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const run = () => {
    if (timer) clearTimeout(timer);
    win.removeEventListener("popstate", run);
    setTimeout(then, 0); // After the router's own popstate handler.
  };
  win.addEventListener("popstate", run);
  timer = setTimeout(run, GIVE_UP_MS); // Its entry was gone already.
}
