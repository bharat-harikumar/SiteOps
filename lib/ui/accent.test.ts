import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ACCENT_BOOT_SCRIPT, ACCENT_KEY, ACCENTS, currentAccent, setAccent, subscribeAccent } from "@/lib/ui/accent";

const blocked = () => {
  throw new Error("Storage blocked");
};

let store: Map<string, string>;
let root: { dataset: Record<string, string> };
let target: EventTarget;

beforeEach(() => {
  store = new Map();
  root = { dataset: {} };
  target = new EventTarget();
  vi.stubGlobal("window", target);
  vi.stubGlobal("document", { documentElement: root });
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

const boot = () => new Function("document", "localStorage", ACCENT_BOOT_SCRIPT)(document, localStorage);

describe("ACCENT_BOOT_SCRIPT", () => {
  it.each([...ACCENTS, null, "", "beige", "0"])("agrees with the module for saved %s", (value) => {
    if (value !== null) store.set(ACCENT_KEY, value);
    boot();
    expect(root.dataset.accent).toBe(currentAccent());
    expect(ACCENTS).toContain(root.dataset.accent);
  });

  it("is blue, and does not throw, when storage is blocked", () => {
    vi.stubGlobal("localStorage", { getItem: blocked });
    boot();
    expect(root.dataset.accent).toBe("blue");
  });

  it("cannot close its own script tag", () => {
    expect(ACCENT_BOOT_SCRIPT).not.toContain("<");
  });
});

describe("setAccent", () => {
  it("stores, applies, tells listeners, and follows other tabs", () => {
    const listener = vi.fn();
    const stop = subscribeAccent(listener);
    setAccent("green");
    expect(store.get(ACCENT_KEY)).toBe("green");
    expect(root.dataset.accent).toBe("green");

    store.set(ACCENT_KEY, "pink"); // written by another tab
    target.dispatchEvent(Object.assign(new Event("storage"), { key: ACCENT_KEY }));
    expect(root.dataset.accent).toBe("pink");
    expect(listener).toHaveBeenCalledTimes(2);

    stop();
    setAccent("blue");
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("still applies when the choice cannot be stored", () => {
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    setAccent("teal");
    expect(root.dataset.accent).toBe("teal");
    expect(currentAccent()).toBe("teal");
  });
});
