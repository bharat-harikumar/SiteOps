import type { ReactNode } from "react";

export type StackPart = { key: string; label: string; value: number };

// Whole class names, so Tailwind and the CSS file agree on them.
const SHARES = ["share-0", "share-1", "share-2", "share-3"];

/** One bar split into up to four shares. A part keeps its colour even when others are empty. */
export function StackBar({ parts, label, slim = false }: { parts: StackPart[]; label: string; slim?: boolean }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  return (
    <div role="img" aria-label={label} className={`flex gap-0.5 overflow-hidden rounded-bar ${slim ? "h-2.5" : "h-4"}`}>
      {parts.map(
        (part, index) =>
          part.value > 0 && (
            <span key={part.key} className={SHARES[index % 4]} style={{ width: `${(part.value / total) * 100}%`, minWidth: 3 }} />
          ),
      )}
    </div>
  );
}

/** Which colour is which, with each part's figure. */
export function StackKey({ parts }: { parts: { key: string; label: string; display: ReactNode }[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(40%,8.5rem)),1fr))] gap-x-4 gap-y-2.25 text-sm">
      {parts.map((part, index) => (
        <li key={part.key} className="flex min-w-0 flex-wrap items-center gap-1.75 text-ink-muted">
          <span className={`size-2.5 shrink-0 rounded-xs ${SHARES[index % 4]}`} aria-hidden="true" />
          {part.label}
          <span className="num ml-auto font-medium text-ink">{part.display}</span>
        </li>
      ))}
    </ul>
  );
}
