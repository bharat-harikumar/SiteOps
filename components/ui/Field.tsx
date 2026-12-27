"use client";

import { createContext, useContext, type ComponentProps, type ReactNode } from "react";

// What a control needs to know about the Field around it, so a caller cannot
// forget to connect the error to the input.
type FieldState = { "aria-describedby"?: string; "aria-invalid"?: true };
const FieldContext = createContext<FieldState>({});
export const useFieldState = () => useContext(FieldContext);

/** Shown, not read out: the control itself says it is required. */
export const RequiredMark = () => (
  <span className="text-danger" aria-hidden="true">
    {" *"}
  </span>
);

export function Field({
  id,
  label,
  required = false,
  error,
  hint,
  children,
}: {
  id: string;
  label: ReactNode;
  required?: boolean;
  error?: string | null;
  hint?: ReactNode;
  children: ReactNode;
}) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  const state: FieldState = {
    ...(describedBy && { "aria-describedby": describedBy }),
    ...(error && { "aria-invalid": true }),
  };
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1.75">
      <label htmlFor={id} className="text-sm text-ink-muted">
        {label}
        {required && <RequiredMark />}
      </label>
      <FieldContext value={state}>{children}</FieldContext>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({ className = "", ...props }: ComponentProps<"input">) {
  return <input {...useFieldState()} className={`field-box min-h-12.5 w-full px-4 text-base ${className}`} {...props} />;
}

export function TextArea({ className = "", rows = 3, style, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      {...useFieldState()}
      rows={rows}
      // Grows with the text instead of showing a drag corner.
      style={{ minHeight: `${rows * 1.5 + 1.75}rem`, ...style }}
      className={`field-box w-full resize-none [field-sizing:content] px-4 py-3.5 text-base ${className}`}
      {...props}
    />
  );
}
