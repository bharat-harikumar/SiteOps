"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { notifyError } from "@/lib/ui/toast";

import { CatalogAddModal, type CatalogCreateResult } from "@/components/catalog/CatalogAddModal";
import { Field } from "@/components/ui/Field";
import { requestJson } from "@/lib/http/client";
import { useApiResult } from "@/lib/http/useApiQuery";
import { Select } from "@/components/ui/Select";

export type SubcategoryOption = {
  subcategoryId: string;
  name: string;
  categoryId: string;
};

type SimilarityResponse = {
  requiresReview: boolean;
  candidates: Array<{ id: string; name: string; score: number; band: "high" | "medium" }>;
};

type SubcategoryListResponse = {
  subcategories: Array<{
    subcategoryId: string;
    categoryId: string;
    name: string;
  }>;
};

type SubcategoryCreateResponse = SubcategoryOption & {
  flaggedForReview?: boolean;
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
};

const ADD = "add"; // Not an id, so it can never be mistaken for a choice.

export function SubcategoryCombobox({ id, label, parentCategoryId, value, onChange, required, siteId, noun, error }: Props) {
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
  const options = selected && !listed.includes(selected) ? [selected, ...listed] : listed;
  // Contextual noun for user-facing copy ("Work type", "Material type", …).
  const itemNoun = noun ?? label;

  async function checkSimilarity(name: string) {
    if (!parentCategoryId) return null;
    const res = await requestJson<SimilarityResponse>("/api/forms/subcategories/similar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, categoryId: parentCategoryId }),
    });
    return res.ok ? { requiresReview: res.data.requiresReview } : null;
  }

  async function createSubcategory({
    name, remark, override,
  }: { name: string; remark: string | null; override: boolean }): Promise<CatalogCreateResult> {
    if (!parentCategoryId) return { status: "error" };
    const res = await requestJson<SubcategoryCreateResponse>("/api/forms/subcategories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name,
        categoryId: parentCategoryId,
        overrideDuplicateWarning: override,
        remarks: remark ?? undefined,
        siteId,
      }),
    });

    if (!res.ok) {
      if (res.status === 409) {
        const details = res.details as
          | { candidates?: SimilarityResponse["candidates"]; requiresReview?: boolean }
          | undefined;
        if (details?.requiresReview && details.candidates?.length) {
          return { status: "needs_override", candidates: details.candidates };
        }
      }
      notifyError(res);
      return { status: "error" };
    }

    const created = {
      subcategoryId: res.data.subcategoryId,
      name: res.data.name,
      categoryId: parentCategoryId,
    };
    void mutate();
    if (res.data.flaggedForReview) {
      toast.success(`Created "${res.data.name}" and flagged for admin review`);
    } else {
      toast.success(`Created "${res.data.name}"`);
    }
    onChange(created);
    return { status: "created" };
  }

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
        onCheckSimilarity={checkSimilarity}
        onCreate={createSubcategory}
      />
    </Field>
  );
}
