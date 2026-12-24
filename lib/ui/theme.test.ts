import { afterEach, describe, expect, it, vi } from "vitest";

import {
  readThemePreference,
  resolveTheme,
  setThemePreference,
  subscribeTheme,
  THEME_BOOT_SCRIPT,
  THEME_KEY,
} from "@/lib/ui/theme";

const saved = (value: string | null) => ({ getItem: () => value });
const blocked = {
  getItem: (): string | null => {
    throw new Error("Storage blocked");
  },
};

afterEach(() => vi.unstubAllGlobals());

describe("readThemePreference", () => {
  it.each([
    [null, "dark"],
    ["purple", "dark"],
    ["", "dark"],
    ["dark", "dark"],
    ["light", "light"],
    ["system", "system"],
  ])("saved %s means %s", (value, expected) => {
    expect(readThemePreference(saved(value))).toBe(expected);
  });

  it("is dark when storage is blocked or missing", () => {
    expect(readThemePreference(blocked)).toBe("dark");
    expect(readThemePreference(null)).toBe("dark");
  });
});

describe("resolveTheme", () => {
  it("follows the phone only for system", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

// The script runs before anything else, so it is tested as the browser runs it.
describe("THEME_BOOT_SCRIPT", () => {
  function boot(storage: { getItem(key: string): string | null }, prefersDark: boolean) {
    const document = { documentElement: { dataset: {} as Record<string, string> } };
    const matchMedia = () => ({ matches: prefersDark });
    new Function("document", "localStorage", "matchMedia", THEME_BOOT_SCRIPT)(document, storage, matchMedia);
    return document.documentElement.dataset.theme;
  }

  it.each([null, "purple", "dark", "light", "system"])("agrees with the module for saved %s", (value) => {
    for (const prefersDark of [true, false]) {
      expect(boot(saved(value), prefersDark)).toBe(resolveTheme(readThemePreference(saved(value)), prefersDark));
    }
  });

  it("is dark, and does not throw, when storage is blocked", () => {
    expect(boot(blocked, false)).toBe("dark");
  });

  it("cannot close its own script tag", () => {
    expect(THEME_BOOT_SCRIPT).not.toContain("<");
  });
});

describe("setThemePreference", () => {
  function fakeBrowser(prefersDark: boolean) {
    const store = new Map<string, string>();
    const root = { dataset: {} as Record<string, string> };
    const media = Object.assign(new EventTarget(), { matches: prefersDark });
    const target = new EventTarget();
    vi.stubGlobal("window", target);
    vi.stubGlobal("document", { documentElement: root });
    vi.stubGlobal("matchMedia", () => media);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    });
    return { store, root, media, target };
  }

  it("stores, applies and tells listeners, for every preference", () => {
    const { store, root } = fakeBrowser(false);
    const listener = vi.fn();
    const stop = subscribeTheme(listener);
    for (const [preference, theme] of [["light", "light"], ["dark", "dark"], ["system", "light"]] as const) {
      setThemePreference(preference);
      expect(store.get(THEME_KEY)).toBe(preference);
      expect(root.dataset.theme).toBe(theme);
    }
    expect(listener).toHaveBeenCalledTimes(3);
    stop();
    setThemePreference("dark");
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("still applies when the choice cannot be stored", () => {
    const { root } = fakeBrowser(true);
    vi.stubGlobal("localStorage", { ...blocked, setItem: blocked.getItem });
    setThemePreference("light");
    expect(root.dataset.theme).toBe("light");
  });

  it("follows the phone and other tabs while subscribed", () => {
    const { store, root, media, target } = fakeBrowser(true);
    const listener = vi.fn();
    const stop = subscribeTheme(listener);
    setThemePreference("system");
    expect(root.dataset.theme).toBe("dark");

    media.matches = false;
    media.dispatchEvent(new Event("change"));
    expect(root.dataset.theme).toBe("light");

    store.set(THEME_KEY, "dark"); // written by another tab
    target.dispatchEvent(Object.assign(new Event("storage"), { key: THEME_KEY }));
    expect(root.dataset.theme).toBe("dark");
    expect(listener).toHaveBeenCalledTimes(3);
    stop();
  });
});
