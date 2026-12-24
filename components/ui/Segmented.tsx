"use client";

export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
}) {
  return (
    <div role="group" aria-label={label} className="sunken scrollbar-none flex gap-0.5 overflow-x-auto rounded-control p-1">
      {options.map((option) => {
        const chosen = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={chosen}
            onClick={() => onChange(option.value)}
            className={`pressable min-h-11 flex-auto whitespace-nowrap rounded-inner px-1.5 text-sm ${chosen ? "raised-sm font-semibold text-ink" : "text-ink-muted"}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
