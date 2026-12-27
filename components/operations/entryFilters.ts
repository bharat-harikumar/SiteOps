import type { FilterField } from "@/lib/ui/filters";

import { SPEND_SORT_OPTIONS, SPEND_TYPES, typeLabel } from "./entryFormat";

// The filters the entry lists share, for components/ui/FilterBar.tsx.

export const DATES: FilterField = { kind: "dates" };

export const KINDS: FilterField = {
  kind: "many",
  key: "types",
  label: "Kinds of entry",
  options: SPEND_TYPES.map((type) => ({ value: type, label: typeLabel[type] })),
};

/** One of a list of names, or all of them. */
export const oneOf = (key: string, label: string, names: string[], all: string): FilterField => ({
  kind: "one",
  key,
  label,
  start: "",
  options: [{ value: "", label: all }, ...names.map((name) => ({ value: name, label: name }))],
});

export const stageField = (stages: string[]) => oneOf("workStage", "Work stage", stages, "All stages");

export const sortField = (start: string, withSpend = true): FilterField => ({
  kind: "one",
  key: "sort",
  label: "Order",
  start,
  options: withSpend ? SPEND_SORT_OPTIONS : SPEND_SORT_OPTIONS.slice(0, 2),
});
