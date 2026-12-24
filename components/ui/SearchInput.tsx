import { Search } from "lucide-react";

import { TextInput } from "./Field";

/** A search box with its icon. `label` is what a screen reader hears; the placeholder is only a hint. */
export function SearchInput({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-3.75 size-5 text-ink-muted" strokeWidth={1.7} aria-hidden />
      <TextInput
        type="search"
        enterKeyHint="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="pl-11.5"
      />
    </div>
  );
}
