import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { afterDismiss, attachBackDismiss } from "./backDismiss";

// Behaves like the browser: back() moves to the previous entry, then fires popstate.
function fakeWindow() {
  const listeners = new Set<() => void>();
  const entries: unknown[] = [null];
  const back = vi.fn(() => {
    entries.pop();
    [...listeners].forEach((fn) => fn());
  });
  const history = {
    get state() {
      return entries[entries.length - 1];
    },
    pushState(state: unknown) {
      entries.push(state);
    },
    back,
  };
  return {
    win: {
      history,
      addEventListener: (_: "popstate", fn: () => void) => listeners.add(fn),
      removeEventListener: (_: "popstate", fn: () => void) => listeners.delete(fn),
    },
    backGesture: () => {
      back();
      back.mockClear(); // so the assertions below count only our own calls
    },
    listenerCount: () => listeners.size,
    back,
  };
}

describe("attachBackDismiss", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it("pushes the back sentinel when the overlay opens", () => {
    const { win } = fakeWindow();
    attachBackDismiss(win, () => vi.fn(), () => false);
    expect(win.history.state).toEqual({ searchOverlay: 1 });
  });

  it("closes the overlay on the back gesture", () => {
    const { win, backGesture } = fakeWindow();
    const onClose = vi.fn();
    attachBackDismiss(win, () => onClose, () => false);
    backGesture();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls the latest onClose without re-attaching when the overlay re-renders", () => {
    // Regression: re-attaching on every new inline onClose ran history.back(),
    // whose async popstate then closed the overlay the moment it opened.
    const { win, backGesture, back } = fakeWindow();
    let current = vi.fn();
    const first = current;
    attachBackDismiss(win, () => current, () => false);
    current = vi.fn(); // a re-render hands the overlay a new inline onClose

    backGesture();
    expect(first).not.toHaveBeenCalled();
    expect(current).toHaveBeenCalledTimes(1);
    expect(back).not.toHaveBeenCalled();
  });

  it("removes its listener and pops the sentinel when the overlay closes", () => {
    const { win, back, listenerCount } = fakeWindow();
    const detach = attachBackDismiss(win, () => vi.fn(), () => false);
    detach();
    expect(listenerCount()).toBe(0);
    vi.runOnlyPendingTimers();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("leaves history alone when the overlay closed to navigate", () => {
    const { win, back } = fakeWindow();
    const detach = attachBackDismiss(win, () => vi.fn(), () => true);
    detach();
    vi.runOnlyPendingTimers();
    expect(back).not.toHaveBeenCalled();
  });

  it("survives React Strict Mode's attach → detach → attach on mount", () => {
    // Regression: the immediate history.back() in the first detach fired a
    // popstate after the re-attach, closing a dialog that mounted open.
    const { win, backGesture, back } = fakeWindow();
    const onClose = vi.fn();
    const pushes = vi.spyOn(win.history, "pushState");

    attachBackDismiss(win, () => onClose, () => false)();
    attachBackDismiss(win, () => onClose, () => false);
    vi.runOnlyPendingTimers();

    expect(back).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(pushes).toHaveBeenCalledTimes(1); // one sentinel, reused
    backGesture();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  describe("an overlay opened over another", () => {
    function stacked() {
      const browser = fakeWindow();
      const closeSheet = vi.fn();
      const closePicker = vi.fn();
      const detachSheet = attachBackDismiss(browser.win, () => closeSheet, () => false);
      const detachPicker = attachBackDismiss(browser.win, () => closePicker, () => false);
      return { ...browser, closeSheet, closePicker, detachSheet, detachPicker };
    }

    it("back closes only the top one", () => {
      const { backGesture, closeSheet, closePicker } = stacked();
      backGesture();
      expect(closePicker).toHaveBeenCalledTimes(1);
      expect(closeSheet).not.toHaveBeenCalled();
    });

    it("picking an option leaves the sheet under it open", () => {
      const { detachPicker, closeSheet, back, win } = stacked();
      detachPicker();
      vi.runOnlyPendingTimers();
      expect(back).toHaveBeenCalledTimes(1);
      expect(closeSheet).not.toHaveBeenCalled();
      expect(win.history.state).toEqual({ searchOverlay: 1 });
    });
  });
});

describe("afterDismiss", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("waits for the overlay's own step back, then runs once", () => {
    // Regression: filters were applied first, and closing the sheet undid them.
    const { win, back, listenerCount } = fakeWindow();
    const detach = attachBackDismiss(win, () => vi.fn(), () => false);
    const apply = vi.fn(() => expect(win.history.state).toBeNull());
    detach();
    afterDismiss(win, apply);
    expect(apply).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(back).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(listenerCount()).toBe(0);
  });

  it("still runs when there is nothing to step back from", () => {
    const { win, listenerCount } = fakeWindow();
    const apply = vi.fn();
    afterDismiss(win, apply);
    vi.runAllTimers();
    expect(apply).toHaveBeenCalledTimes(1);
    expect(listenerCount()).toBe(0);
  });
});
