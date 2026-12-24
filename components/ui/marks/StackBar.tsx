export type StackPart = { key: string; label: string; value: number };

/** One bar split into shares, darkest first. The rows beside it say which is which. */
export function StackBar({ parts, label }: { parts: StackPart[]; label: string }) {
  const shown = parts.filter((part) => part.value > 0);
  const total = shown.reduce((sum, part) => sum + part.value, 0);
  return (
    <div role="img" aria-label={label} className="track flex h-4 gap-0.5 overflow-hidden rounded-full">
      {shown.map((part, index) => (
        <span
          key={part.key}
          className="bg-(--mark)"
          style={{
            width: `${(part.value / total) * 100}%`,
            opacity: 1 - (index / Math.max(1, shown.length)) * 0.65,
          }}
        />
      ))}
    </div>
  );
}
