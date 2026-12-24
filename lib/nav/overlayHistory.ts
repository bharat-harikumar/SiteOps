/**
 * History plumbing for overlays (sheets, dialogs, pickers, search).
 *
 * While an overlay is open we push a sentinel entry so the browser back button
 * or swipe-back dismisses it instead of leaving the page. On teardown the
 * sentinel has to be popped again, but NOT when the overlay closed because the
 * user picked a link in it: the router navigates in the same tick, so popping
 * would undo the navigation.
 *
 * Overlays stack (a picker or a confirm over a sheet), so each entry records
 * how deep it is.
 */

export type HistoryLike = {
  readonly state: unknown;
  pushState(state: unknown, unused: string): void;
  back(): void;
};

export const OVERLAY_HISTORY_KEY = "searchOverlay";

/** How many overlays the current history entry sits inside. 0 is the page itself. */
export function overlayDepth(history: Pick<HistoryLike, "state">): number {
  return Number((history.state as Record<string, unknown> | null)?.[OVERLAY_HISTORY_KEY] ?? 0);
}

/** Push the entry that back/swipe-back will pop to dismiss the overlay. Returns its depth. */
export function pushOverlayEntry(history: HistoryLike): number {
  const depth = overlayDepth(history) + 1;
  history.pushState({ [OVERLAY_HISTORY_KEY]: depth }, "");
  return depth;
}

/**
 * Pop the overlay's own entry on teardown. Skipped when it is already gone (a
 * real popstate consumed it), so we never eat an unrelated history entry.
 */
export function popOverlayEntry(history: HistoryLike, depth: number): void {
  if (overlayDepth(history) < depth) return;
  history.back();
}
