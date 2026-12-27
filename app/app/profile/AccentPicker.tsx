'use client';

import { Check } from 'lucide-react';
import { useSyncExternalStore } from 'react';

import { ACCENTS, currentAccent, DEFAULT_ACCENT, setAccent, subscribeAccent } from '@/lib/ui/accent';

/** A circle per app colour; a tap applies it straight away. */
export function AccentPicker() {
  const chosen = useSyncExternalStore(subscribeAccent, currentAccent, () => DEFAULT_ACCENT);
  return (
    <div className="grid gap-2">
      <p className="flex justify-between gap-3">
        <span>App colour</span>
        <span className="capitalize text-ink-muted">{chosen}</span>
      </p>
      <div role="group" aria-label="App colour" className="grid grid-cols-6 justify-items-center gap-y-1">
        {ACCENTS.map((accent) => (
          <button
            key={accent}
            type="button"
            aria-label={accent}
            aria-pressed={accent === chosen}
            onClick={() => setAccent(accent)}
            className="pressable grid size-11 place-items-center rounded-full"
          >
            {/* data-accent makes the circle take its own colour, not the chosen one. It is
                the bars' colour: in light, honey and grey share a dark button. */}
            <span data-accent={accent} className="grid size-9 place-items-center rounded-full bg-viz text-card">
              {accent === chosen && <Check className="size-5" strokeWidth={2.4} aria-hidden />}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
