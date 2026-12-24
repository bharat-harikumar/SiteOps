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
    <div role="group" aria-label={label} className="sunken flex gap-0.5 rounded-control p-1">
      {options.map((option) => {
        const chosen = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={chosen}
            onClick={() => onChange(option.value)}
            className={`pressable min-h-11 flex-auto rounded-md px-2 text-sm ${chosen ? "raised-sm font-semibold text-ink" : "text-ink-muted"}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
