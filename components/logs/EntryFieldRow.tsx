import { CountInput } from "@/components/ui/CountInput";
import { DatePicker } from "@/components/ui/DatePicker";
import { Field, TextArea, TextInput } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";

import { numericInputModeFor, type EntryField } from "./entryFieldRegistry";
import type { SubcategoryOption } from "@/components/catalog/useCatalogCreate";
import { SubcategoryCombobox } from "./SubcategoryCombobox";
import { UnitSelect, type UnitOption } from "./UnitSelect";

export type FieldValue = string | number | SubcategoryOption | UnitOption | null;

export const isCounted = (field: EntryField) => field.name === "count";

/** One field of an entry form, drawn as its kind asks. */
export function EntryFieldRow({
  field,
  value,
  onChange,
  categoryId = "",
  siteId,
  allowedUnitNames,
  first,
  hint,
  error,
}: {
  field: EntryField;
  value: FieldValue;
  onChange: (v: FieldValue) => void;
  categoryId?: string;
  siteId?: string;
  allowedUnitNames?: string[];
  /** Choices of a catalog list to show before the others. */
  first?: string[];
  hint?: string;
  error: string | null;
}) {
  const id = `field-${field.name}`;
  const text = String(value ?? "");

  if (field.kind === "unit") {
    return (
      <UnitSelect
        id={id}
        label={field.label}
        value={value as UnitOption | null}
        onChange={onChange}
        required={field.required}
        allowedNames={allowedUnitNames}
        error={error}
      />
    );
  }
  if (field.kind === "subcategory") {
    return (
      <SubcategoryCombobox
        id={id}
        label={field.label}
        noun={field.noun}
        parentCategoryId={categoryId}
        value={value as SubcategoryOption | null}
        onChange={onChange}
        required={field.required}
        siteId={siteId}
        first={first}
        error={error}
      />
    );
  }
  if (isCounted(field)) {
    const { min = 0, max, step = 1, required } = field;
    return (
      <CountInput id={id} label={field.label} value={text} onChange={onChange} rules={{ min, max, step, required }} error={error} slider />
    );
  }

  const money = field.kind === "number" && /cost|amount/i.test(field.name);
  return (
    <Field id={id} label={money ? `${field.label} (₹)` : field.label} required={field.required} hint={hint} error={error}>
      {field.kind === "select" ? (
        <Select
          id={id}
          value={text}
          onChange={onChange}
          required={field.required}
          options={[{ value: "", label: "Choose one" }, ...(field.options ?? [])]}
        />
      ) : field.kind === "textarea" ? (
        <TextArea
          id={id}
          rows={2}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          required={field.required}
          placeholder={field.placeholder}
        />
      ) : field.kind === "date" ? (
        <DatePicker id={id} value={text} onChange={onChange} clearable={!field.required} />
      ) : (
        <TextInput
          id={id}
          type={field.kind === "number" ? "number" : "text"}
          inputMode={numericInputModeFor(field)}
          enterKeyHint="next"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          min={field.min}
          max={field.max}
          step={field.step}
          placeholder={field.placeholder}
          required={field.required}
        />
      )}
    </Field>
  );
}
