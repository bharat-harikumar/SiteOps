"use client";

import { useEffect, useState } from "react";
import { notifyError } from "@/lib/ui/toast";

import { CatalogAddModal } from "@/components/catalog/CatalogAddModal";
import { useCatalogCreate, type SubcategoryOption } from "@/components/catalog/useCatalogCreate";
import { Field } from "@/components/ui/Field";
import { useApiResult } from "@/lib/http/useApiQuery";
import { Select } from "@/components/ui/Select";

type SubcategoryListResponse = {
  subcategories: Array<{
    subcategoryId: string;
    categoryId: string;
    name: string;
  }>;
};

type Props = {
  id: string;
  label: string;
  parentCategoryId: string;
  value: SubcategoryOption | null;
  onChange: (value: SubcategoryOption | null) => void;
  required?: boolean;
  siteId?: string;
  // Contextual noun for the add CTA ("Work type" -> "Add a new work type").
  // Defaults to the field label.
  noun?: string;
  error?: string | null;
  /** Names to list before the others. */
  first?: string[];
};

const ADD = "add"; // Not an id, so it can never be mistaken for a choice.

export function SubcategoryCombobox({ id, label, parentCategoryId, value, onChange, required, siteId, noun, error, first = [] }: Props) {
  const [adding, setAdding] = useState(false);
  // Shared cache: a list seen once opens at once the next time.
  const { data: result, isLoading, mutate } = useApiResult<SubcategoryListResponse>(
    parentCategoryId ? `/api/forms/categories/${parentCategoryId}` : null,
  );
  useEffect(() => {
    if (result && !result.ok) notifyError(result);
  }, [result]);

  const listed: SubcategoryOption[] = result?.ok
    ? (result.data.subcategories ?? []).map(({ subcategoryId, name }) => ({ subcategoryId, name, categoryId: parentCategoryId }))
    : [];
  // A saved entry may carry a type since renamed or removed; keep it pickable.
  const selected = value
    ? (listed.find((item) => item.subcategoryId === value.subcategoryId || item.name === value.name) ?? value)
    : null;
  const known = selected && !listed.includes(selected) ? [selected, ...listed] : listed;
  const isFirst = ({ name }: SubcategoryOption) => first.includes(name);
  const options = [...known.filter(isFirst), ...known.filter((item) => !isFirst(item))];
  // Contextual noun for user-facing copy ("Work type", "Material type", …).
  const itemNoun = noun ?? label;

  const create = useCatalogCreate({
    parentCategoryId,
    siteId,
    onCreated: (item) => {
      void mutate();
      onChange(item);
    },
  });

  return (
    <Field id={id} label={label} required={required} error={error}>
      <Select
        id={id}
        value={selected?.subcategoryId ?? ""}
        onChange={(next) => {
          if (next === ADD) setAdding(true);
          else onChange(options.find((item) => item.subcategoryId === next) ?? null);
        }}
        required={required}
        disabled={!parentCategoryId || (isLoading && !result)}
        label={label}
        options={[
          { value: "", label: isLoading && !result ? "Loading…" : required ? "Choose one" : "None" },
          ...options.map((item) => ({ value: item.subcategoryId, label: item.name })),
          { value: ADD, label: `+ Add a new ${itemNoun.toLowerCase()}` },
        ]}
      />
      <CatalogAddModal
        open={adding}
        onClose={() => setAdding(false)}
        noun={itemNoun}
        withRemark
        {...create}
      />
    </Field>
  );
}
