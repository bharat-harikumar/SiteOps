"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useId, useState } from "react";

import { afterDismiss } from "@/lib/nav/backDismiss";
import {
  activeFilters,
  inOrder,
  quickDates,
  startValues,
  toggleChoice,
  type FilterField,
  type FilterOption,
  type FilterValues,
} from "@/lib/ui/filters";
import { useLocalToday } from "@/lib/ui/useLocalToday";

import { Button } from "./Button";
import { DatePicker } from "./DatePicker";
import { Field } from "./Field";
import { Select } from "./Select";
import { Sheet } from "./Sheet";

const AS_BUTTONS = 4; // Up to this many choices show at once; more go in a dropdown.

/**
 * The filters of a list: one button that opens them all, and the ones in force
 * by name, each with its own way out. Describe the filters in `fields`; nothing
 * changes until the sheet is applied, and then `onApply` gets every value.
 */
export function FilterBar({
  fields,
  values,
  onApply,
  noun = "entries",
}: {
  fields: readonly FilterField[];
  /** What is in force now. */
  values: FilterValues;
  onApply: (values: FilterValues) => void;
  /** What the list holds, for "Filter entries" and "Show entries". */
  noun?: string;
}) {
  const today = useLocalToday();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(values);
  const active = activeFilters(fields, values, today);
  const set = (patch: FilterValues) => setDraft((current) => ({ ...current, ...patch }));
  const finish = (next: FilterValues) => {
    setOpen(false);
    afterDismiss(window, () => onApply(next)); // Applying may change the address.
  };

  return (
    <div className="grid gap-row">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setDraft(values); // Always starts from what is in force.
          setOpen(true);
        }}
        className="pressable raised-sm flex min-h-12.5 items-center gap-3 rounded-field px-4 text-left font-medium"
      >
        <SlidersHorizontal className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />
        <span className="flex-1">Filters</span>
        {active.length > 0 ? (
          <span className="num rounded-full bg-accent px-2.5 py-1 text-sm font-semibold leading-none text-on-accent">{active.length} on</span>
        ) : (
          <span className="text-sm font-normal text-ink-muted">Showing all</span>
        )}
      </button>

      {active.length > 0 && (
        <ul aria-label="Filters in force" className="flex flex-wrap gap-2">
          {active.map(({ key, label, without }) => (
            <li key={key} className="min-w-0">
              <button
                type="button"
                aria-label={`Remove filter: ${label}`}
                onClick={() => onApply(without)}
                className="pressable flex min-h-11 max-w-full items-center gap-2 rounded-full bg-accent-soft px-3.5 text-left text-sm font-semibold text-accent-text"
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
                <X className="size-4 shrink-0" strokeWidth={2.2} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`Filter ${noun}`}
        footer={
          <>
            <Button variant="raised" onClick={() => finish(startValues(fields))}>
              Clear all
            </Button>
            <Button onClick={() => finish(inOrder(draft))}>Show {noun}</Button>
          </>
        }
      >
        <div className="grid gap-5">
          {fields.map((field) =>
            field.kind === "dates" ? (
              <Dates key="dates" values={draft} onChange={set} today={today} />
            ) : (
              <Choice key={field.key} field={field} value={draft[field.key] ?? ""} onChange={(value) => set({ [field.key]: value })} />
            ),
          )}
        </div>
      </Sheet>
    </div>
  );
}

function Dates({ values, onChange, today }: { values: FilterValues; onChange: (patch: FilterValues) => void; today: string | null }) {
  const id = useId();
  const [openDate, setOpenDate] = useState<"from" | "to" | null>(null);
  return (
    <div className="grid gap-3">
      <Group label="Dates">
        {today &&
          quickDates(today).map(({ label, from, to }) => (
            <Pick key={label} label={label} chosen={values.from === from && values.to === to} onClick={() => onChange({ from, to })} />
          ))}
      </Group>
      <div className="grid grid-cols-2 gap-3">
        {(["from", "to"] as const).map((end) => (
          <Field key={end} id={`${id}-${end}`} label={end === "from" ? "From" : "To"}>
            <DatePicker
              id={`${id}-${end}`}
              value={values[end] ?? ""}
              onChange={(value) => onChange({ [end]: value })}
              open={openDate === end}
              onOpenChange={(next) => setOpenDate(next ? end : null)}
            />
          </Field>
        ))}
      </div>
    </div>
  );
}

function Choice({
  field,
  value,
  onChange,
}: {
  field: Exclude<FilterField, { kind: "dates" }>;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  if (field.kind === "many") {
    const chosen = value.split(",");
    return (
      <Group label={field.label}>
        <Pick label="All" chosen={!value} onClick={() => onChange("")} />
        {field.options.map((option) => (
          <Pick
            key={option.value}
            label={option.label}
            chosen={chosen.includes(option.value)}
            onClick={() => onChange(toggleChoice(value, option.value, field.options))}
          />
        ))}
      </Group>
    );
  }
  if (field.options.length <= AS_BUTTONS) {
    return (
      <Group label={field.label}>
        {field.options.map((option) => (
          <Pick key={option.value} label={option.label} chosen={option.value === value} onClick={() => onChange(option.value)} />
        ))}
      </Group>
    );
  }
  // A value from a link stays pickable after it is renamed or removed.
  const options: FilterOption[] = field.options.some((option) => option.value === value)
    ? [...field.options]
    : [...field.options, { value, label: value }];
  return (
    <Field id={id} label={field.label}>
      <Select id={id} value={value} onChange={onChange} options={options} />
    </Field>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="grid gap-1.75">
      <p className="text-sm text-ink-muted" aria-hidden="true">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Pick({ label, chosen, onClick }: { label: string; chosen: boolean; onClick: () => void }) {
  return (
    <Button size="sm" variant={chosen ? "solid" : "raised"} aria-pressed={chosen} onClick={onClick}>
      {label}
    </Button>
  );
}
