// What a list can be filtered by. A page describes its filters as fields and
// keeps the values; components/ui/FilterBar.tsx draws and edits them.

import { parseDateValue, rangeName, toDateValue } from "./localDate";

export type FilterOption = { value: string; label: string };
export type FilterField =
  /** Two dates, under the keys `from` and `to`. */
  | { kind: "dates" }
  /** One choice. `start` is the value that means nobody has chosen. */
  | { kind: "one"; key: string; label: string; start: string; options: readonly FilterOption[] }
  /** Any number of choices, joined by commas. Empty means all of them. */
  | { kind: "many"; key: string; label: string; options: readonly FilterOption[] };
export type FilterValues = Record<string, string>;

/** Every field as it is before anyone chooses. */
export function startValues(fields: readonly FilterField[]): FilterValues {
  const values: FilterValues = {};
  for (const field of fields) {
    if (field.kind === "dates") Object.assign(values, { from: "", to: "" });
    else values[field.key] = field.kind === "one" ? field.start : "";
  }
  return values;
}

/** The filters in force, each in words and with the values that remove it. */
export function activeFilters(
  fields: readonly FilterField[],
  values: FilterValues,
  today: string | null,
): { key: string; label: string; without: FilterValues }[] {
  return fields.flatMap((field) => {
    const [none, key] = [startValues([field]), field.kind === "dates" ? "dates" : field.key];
    if (Object.entries(none).every(([name, start]) => (values[name] ?? start) === start)) return [];
    const nameOf = (value: string) =>
      (field.kind === "dates" ? undefined : field.options.find((option) => option.value === value)?.label) ?? value;
    const label =
      field.kind === "dates"
        ? rangeName(values.from ?? "", values.to ?? "", today)
        : values[field.key].split(field.kind === "many" ? "," : /$^/).map(nameOf).join(", ");
    return [{ key, label, without: { ...values, ...none } }];
  });
}

/** The values as a query string, leaving out what nobody chose. */
export function filterQuery(fields: readonly FilterField[], values: FilterValues): string {
  const params = new URLSearchParams();
  for (const [key, start] of Object.entries(startValues(fields))) {
    if ((values[key] ?? start) !== start) params.set(key, values[key]);
  }
  return params.toString();
}

/** Dates picked the wrong way round are turned, not left to match nothing. */
export function inOrder(values: FilterValues): FilterValues {
  return values.from && values.to && values.from > values.to ? { ...values, from: values.to, to: values.from } : values;
}

/** Adds a choice to a "many" value, or takes it out. All of them is the same as none. */
export function toggleChoice(value: string, choice: string, options: readonly FilterOption[]): string {
  const chosen = new Set(value.split(",").filter(Boolean));
  if (!chosen.delete(choice)) chosen.add(choice);
  return chosen.size === options.length ? "" : options.filter((option) => chosen.has(option.value)).map((option) => option.value).join(",");
}

export function quickDates(today: string): { label: string; from: string; to: string }[] {
  const now = parseDateValue(today);
  const day = (year: number, month: number, date: number) => toDateValue(new Date(year, month, date));
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const yesterday = day(y, m, d - 1);
  return [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: yesterday, to: yesterday },
    { label: "This week", from: day(y, m, d - ((now.getDay() + 6) % 7)), to: today }, // From Monday.
    { label: "This month", from: day(y, m, 1), to: today },
    { label: "Last month", from: day(y, m - 1, 1), to: day(y, m, 0) },
    { label: "All dates", from: "", to: "" },
  ];
}
