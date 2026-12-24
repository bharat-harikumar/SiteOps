import type { ReactNode } from "react";

export type StatusTone = "active" | "blocked" | "pending" | "done";

// Each tone also has its own mark shape, so it can be told apart without colour.
const TONES: Record<StatusTone, { text: string; mark: string }> = {
  active: { text: "text-ink-muted", mark: "rounded-full bg-viz" },
  blocked: { text: "text-danger", mark: "rounded-xs bg-danger" },
  pending: { text: "text-warning", mark: "rounded-full border-2 border-warning" },
  done: { text: "text-ink-muted", mark: "rounded-full bg-ink-muted" },
};

export function StatusTag({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  const { text, mark } = TONES[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[0.84375rem] font-medium ${text}`}>
      <span className={`size-2 shrink-0 ${mark}`} aria-hidden="true" />
      {children}
    </span>
  );
}
