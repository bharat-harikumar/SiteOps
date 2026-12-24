"use client";

import { Calendar, SlidersHorizontal } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { Button, IconButton } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { rangeName } from "@/lib/ui/localDate";
import { useLocalToday } from "@/lib/ui/useLocalToday";

export type DateRange = { from: string; to: string };

/**
 * The dates being shown, and a round button for the rest. Both open one sheet;
 * nothing changes until "Show entries".
 */
export function FilterBar({
  applied,
  range,
  onRange,
  activeCount,
  canApply = true,
  onApply,
  onClear,
  onDismiss,
  children,
}: {
  /** The range in force, shown on the button. */
  applied: DateRange;
  /** The range being chosen in the sheet. */
  range: DateRange;
  onRange: (range: DateRange) => void;
  /** Filters in force besides the dates. */
  activeCount: number;
  canApply?: boolean;
  onApply: () => void;
  onClear: () => void;
  /** Closed without applying: put the choices back. */
  onDismiss: () => void;
  children?: ReactNode;
}) {
  const id = useId();
  const today = useLocalToday();
  const [open, setOpen] = useState(false);
  const [openDate, setOpenDate] = useState<"from" | "to" | null>(null);

  const finish = (then: () => void) => {
    setOpen(false);
    then();
  };

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pressable raised-sm flex min-h-12.5 min-w-0 flex-1 items-center justify-between gap-3 rounded-field px-4 text-left font-medium"
      >
        <span className="truncate">{rangeName(applied.from, applied.to, today)}</span>
        <Calendar className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />
      </button>
      <IconButton
        label={activeCount > 0 ? `Filters, ${activeCount} on` : "Filters"}
        icon={SlidersHorizontal}
        badge={activeCount > 0}
        onClick={() => setOpen(true)}
      />

      <Sheet
        open={open}
        onClose={() => finish(onDismiss)}
        title="Filter entries"
        footer={
          <>
            <Button variant="raised" onClick={() => finish(onClear)}>
              Clear all
            </Button>
            <Button disabled={!canApply} onClick={() => finish(onApply)}>
              Show entries
            </Button>
          </>
        }
      >
        <div className="grid gap-card">
          <div className="grid grid-cols-2 gap-3">
            {(["from", "to"] as const).map((end) => (
              <Field key={end} id={`${id}-${end}`} label={end === "from" ? "From" : "To"}>
                <DatePicker
                  id={`${id}-${end}`}
                  value={range[end]}
                  onChange={(value) => onRange({ ...range, [end]: value })}
                  open={openDate === end}
                  onOpenChange={(next) => setOpenDate(next ? end : null)}
                />
              </Field>
            ))}
          </div>
          {children}
        </div>
      </Sheet>
    </div>
  );
}
