import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";

import { SPEND_SORT_OPTIONS } from "./entryFormat";

/** Work stage, inside the filter sheet. A stage from a link stays pickable after it is renamed or removed. */
export function StageField({ value, onChange, stages }: { value: string; onChange: (value: string) => void; stages: string[] }) {
  return (
    <Field id="filter-stage" label="Work stage">
      <Select
        id="filter-stage"
        value={value}
        onChange={onChange}
        options={[
          { value: "", label: "All stages" },
          ...Array.from(new Set(value ? [...stages, value] : stages)).map((stage) => ({ value: stage, label: stage })),
        ]}
      />
    </Field>
  );
}

export function SortField({ value, onChange, withSpend }: { value: string; onChange: (value: string) => void; withSpend: boolean }) {
  return (
    <Field id="filter-sort" label="Order">
      <Select id="filter-sort" value={value} onChange={onChange} options={withSpend ? SPEND_SORT_OPTIONS : SPEND_SORT_OPTIONS.slice(0, 2)} />
    </Field>
  );
}
