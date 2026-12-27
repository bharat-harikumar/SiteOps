"use client";

import { Minus, Plus } from "lucide-react";
import { startTransition, useState, type CSSProperties } from "react";

import { clampPercent, countScale } from "@/lib/ui/scale";

import { IconButton } from "./Button";
import { RequiredMark } from "./Field";

const SLIDER_LIMIT = 1000; // Past this a finger cannot pick a number.

/**
 * Counting people or things: type it, tap − / +, or drag the numbered slider.
 * It shows its own label, so it does not go inside a Field.
 * Works on the form's own strings, so an empty field stays empty and never
 * turns into 0, and anything odd ("3.5") is left for the form's validator.
 */
export function CountInput({
  id,
  label,
  error,
  value,
  onChange,
  rules,
  slider = false,
  floor = 20,
  disabled = false,
}: {
  id: string;
  label: string;
  error?: string | null;
  value: string;
  onChange: (next: string) => void;
  rules: { min: number; max?: number; step: number; required?: boolean };
  slider?: boolean;
  floor?: 20 | 100;
  disabled?: boolean;
}) {
  // While a finger is on the slider the number follows it here, and the form
  // around it catches up without holding the finger back.
  const [drag, setDrag] = useState<{ from: string; now: string; scale: ReturnType<typeof countScale> } | null>(null);
  const shown = drag?.now ?? value;

  const number = shown.trim() === "" ? null : Number(shown);
  const { min, max = Number.POSITIVE_INFINITY } = rules;
  const within = (next: number) => String(Math.min(max, Math.max(min, next)));
  const stepTo = (next: number) => onChange(within(next));

  const canSlide = slider && (number === null || (Number.isInteger(number) && number >= 0 && number <= SLIDER_LIMIT));
  const scale = drag?.scale ?? countScale(number ?? 0, floor);

  function finishDrag(next: string) {
    if (!drag) return;
    setDrag(null);
    onChange(next);
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      {/* With very large text the buttons drop under the label. */}
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={id} className="min-w-0 flex-1 basis-20 text-lg font-medium leading-tight tracking-tight">
          {label}
          {rules.required && <RequiredMark />}
        </label>
        <div className="flex max-w-full items-center gap-3">
          <IconButton
            label={`One fewer: ${label}`}
            icon={Minus}
            disabled={disabled || number === null || number <= min}
            onClick={() => stepTo(Math.ceil(number ?? 0) - 1)}
          />
          <input
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            id={id}
            type="number"
            inputMode="numeric"
            value={shown}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            {...rules}
            className="field-box count-box num h-12.5 w-19.5 min-w-0 text-center text-[1.75rem] tracking-tight"
          />
          <IconButton
            label={`One more: ${label}`}
            icon={Plus}
            disabled={disabled || (number !== null && number >= max)}
            onClick={() => stepTo(Math.floor(number || 0) + 1)}
          />
        </div>
      </div>
      {canSlide && (
        <div className="count-slider sunken rounded-control">
          <div
            className="count-marks"
            style={{ "--at": `${clampPercent(((number ?? 0) / scale.max) * 100)}%`, "--marks": scale.max / scale.step } as CSSProperties}
            aria-hidden="true"
          >
            {scale.labels.map((mark) => (
              <span key={mark} className="num text-xs leading-none text-ink-muted" style={{ left: `${(mark / scale.max) * 100}%` }}>
                {mark}
              </span>
            ))}
          </div>
          <input
            type="range"
            disabled={disabled}
            aria-label={`${label}, slider`}
            min={0}
            max={scale.max}
            step={scale.step}
            value={number ?? 0}
            onPointerDown={() => setDrag({ from: value, now: value, scale })}
            onChange={(event) => {
              const next = within(Number(event.target.value));
              if (!drag) return onChange(next); // Arrow keys.
              setDrag({ ...drag, now: next });
              startTransition(() => onChange(next));
            }}
            onPointerUp={() => finishDrag(shown)}
            // The finger turned out to be scrolling the page.
            onPointerCancel={() => finishDrag(drag?.from ?? value)}
          />
        </div>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
