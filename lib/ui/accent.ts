// The app colour a person picks. The choice lives on this device and shows as
// <html data-accent>, which app/styles/accents.css reads.

export const ACCENTS = ["blue", "sky", "teal", "green", "yellow", "honey", "orange", "red", "pink", "purple", "indigo", "grey"] as const;
export type Accent = (typeof ACCENTS)[number];

export const ACCENT_KEY = "siteops:accent";
export const DEFAULT_ACCENT: Accent = "blue";

const isAccent = (value: unknown): value is Accent => (ACCENTS as readonly unknown[]).includes(value);

// Inlined in <head> so the colour applies before first paint. Built only from
// the constants above.
export const ACCENT_BOOT_SCRIPT = `(function(){var a=${JSON.stringify(DEFAULT_ACCENT)};try{var s=localStorage.getItem(${JSON.stringify(
  ACCENT_KEY,
)});if(${JSON.stringify(ACCENTS)}.indexOf(s)>-1)a=s}catch(e){}document.documentElement.dataset.accent=a})();`;

// Kept in memory as well, so a choice still holds on this page when it cannot
// be stored.
let chosen: Accent | null = null;
const listeners = new Set<() => void>();

export function currentAccent(): Accent {
  if (chosen) return chosen;
  try {
    const saved = localStorage.getItem(ACCENT_KEY);
    if (isAccent(saved)) return saved;
  } catch {
    // Storage blocked (private mode, disabled site data).
  }
  return DEFAULT_ACCENT;
}

function applyAccent(): void {
  document.documentElement.dataset.accent = currentAccent();
  listeners.forEach((listener) => listener());
}

export function setAccent(accent: Accent): void {
  chosen = accent;
  try {
    localStorage.setItem(ACCENT_KEY, accent);
  } catch {
    // The choice just won't survive a reload.
  }
  applyAccent();
}

function onStorage(event: StorageEvent): void {
  // A null key means another tab cleared everything.
  if (event.key !== ACCENT_KEY && event.key !== null) return;
  chosen = null;
  applyAccent();
}

/** While anyone is subscribed, the page follows other open tabs. */
export function subscribeAccent(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}
