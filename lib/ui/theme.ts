// Light, dark, or the phone's own setting. The choice lives on this device and
// shows as <html data-theme>, which app/styles/tokens.css reads.

export type ThemePreference = "system" | "light" | "dark";
export type Theme = "light" | "dark";

export const THEME_KEY = "siteops:theme";
const DEFAULT_PREFERENCE = "dark"; // The app was dark only, so it stays so until someone chooses.
const PREFERS_DARK = "(prefers-color-scheme: dark)";

// The strip behind the phone's status bar, in both themes: iOS always draws
// white text there.
export const STATUS_BAR_COLOR = "#23292d";

export function readThemePreference(
  storage: Pick<Storage, "getItem"> | null | undefined,
): ThemePreference {
  try {
    const saved = storage?.getItem(THEME_KEY);
    if (saved === "system" || saved === "light" || saved === "dark") return saved;
  } catch {
    // Storage blocked (private mode, disabled site data).
  }
  return DEFAULT_PREFERENCE;
}

export function resolveTheme(preference: ThemePreference, prefersDark: boolean): Theme {
  if (preference !== "system") return preference;
  return prefersDark ? "dark" : "light";
}

// Inlined in <head> so the theme applies before first paint. Built only from
// the constants above. Must agree with the two functions above; the test runs both.
export const THEME_BOOT_SCRIPT = `(function(){var t=${JSON.stringify(DEFAULT_PREFERENCE)};try{var s=localStorage.getItem(${JSON.stringify(
  THEME_KEY,
)});if(s==="light")t=s;if(s==="system")t=matchMedia(${JSON.stringify(
  PREFERS_DARK,
)}).matches?"dark":"light"}catch(e){}document.documentElement.dataset.theme=t})();`;

// Kept in memory as well, so a choice still holds on this page when it cannot
// be stored.
let chosen: ThemePreference | null = null;
const listeners = new Set<() => void>();

export function currentThemePreference(): ThemePreference {
  if (chosen) return chosen;
  try {
    return readThemePreference(localStorage); // Even reading the property can throw.
  } catch {
    return DEFAULT_PREFERENCE;
  }
}

export function currentTheme(): Theme {
  return resolveTheme(currentThemePreference(), matchMedia(PREFERS_DARK).matches);
}

function applyTheme(): void {
  document.documentElement.dataset.theme = currentTheme();
  listeners.forEach((listener) => listener());
}

export function setThemePreference(preference: ThemePreference): void {
  chosen = preference;
  try {
    localStorage.setItem(THEME_KEY, preference);
  } catch {
    // The choice just won't survive a reload.
  }
  applyTheme();
}

function onStorage(event: StorageEvent): void {
  // A null key means another tab cleared everything.
  if (event.key !== THEME_KEY && event.key !== null) return;
  chosen = null;
  applyTheme();
}

/** While anyone is subscribed, the page follows the phone and other open tabs. */
export function subscribeTheme(listener: () => void): () => void {
  if (listeners.size === 0) {
    window.addEventListener("storage", onStorage);
    matchMedia(PREFERS_DARK).addEventListener("change", applyTheme);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.removeEventListener("storage", onStorage);
    matchMedia(PREFERS_DARK).removeEventListener("change", applyTheme);
  };
}
