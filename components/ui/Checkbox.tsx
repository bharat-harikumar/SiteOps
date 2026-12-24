"use client";

import { Check } from "lucide-react";
import type { InputHTMLAttributes } from "react";

// Native checkbox/radio inputs (keeping their form and accessibility
// behaviour) restyled with appearance-none, so they match the app instead
// of the browser's white boxes. Pair with a <label> as before.

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

const BASE =
  "peer size-6 cursor-pointer appearance-none border border-field-line bg-well checked:border-accent disabled:cursor-not-allowed disabled:opacity-55";

export function Checkbox({ className, ...props }: Props) {
  return (
    <span className={`relative inline-flex size-6 shrink-0 ${className ?? ""}`}>
      <input type="checkbox" {...props} className={`${BASE} rounded-sm checked:bg-accent`} />
      <Check
        aria-hidden
        strokeWidth={3}
        className="pointer-events-none absolute inset-0 m-auto size-4 text-on-accent opacity-0 transition-opacity peer-checked:opacity-100"
      />
    </span>
  );
}

export function Radio({ className, ...props }: Props) {
  return (
    <span className={`relative inline-flex size-6 shrink-0 ${className ?? ""}`}>
      <input type="radio" {...props} className={`${BASE} rounded-full`} />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 m-auto size-3 scale-0 rounded-full bg-accent transition-transform peer-checked:scale-100"
      />
    </span>
  );
}
