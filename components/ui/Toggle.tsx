"use client";

// Switch used for boolean settings and filters (e.g. "Show inactive items").
export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center justify-between gap-4 text-left font-semibold text-ink"
    >
      {label}
      <span
        aria-hidden="true"
        className={`relative h-8 w-14 shrink-0 rounded-full ${checked ? "bg-viz" : "sunken outline outline-1 -outline-offset-1 outline-line"}`}
      >
        <span
          className={`absolute left-1 top-1 size-6 rounded-full bg-knob transition-transform duration-150 ease-out ${checked ? "translate-x-6" : ""}`}
        />
      </span>
    </button>
  );
}
