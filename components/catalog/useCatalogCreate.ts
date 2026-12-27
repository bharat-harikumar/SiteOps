"use client";

import { toast } from "sonner";

import type { CatalogCreateResult } from "@/components/catalog/CatalogAddModal";
import { requestJson } from "@/lib/http/client";
import { notifyError } from "@/lib/ui/toast";

export type SubcategoryOption = {
  subcategoryId: string;
  name: string;
  categoryId: string;
};

type SimilarityResponse = {
  requiresReview: boolean;
  candidates: Array<{ id: string; name: string; score: number; band: "high" | "medium" }>;
};

type SubcategoryCreateResponse = SubcategoryOption & {
  flaggedForReview?: boolean;
};

/** The two calls CatalogAddModal needs to add an item to one catalog list from a form. */
export function useCatalogCreate({
  parentCategoryId,
  siteId,
  onCreated,
}: {
  parentCategoryId: string;
  siteId?: string;
  onCreated: (item: SubcategoryOption) => void;
}) {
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
    if (res.data.flaggedForReview) {
      toast.success(`Created "${res.data.name}" and flagged for admin review`);
    } else {
      toast.success(`Created "${res.data.name}"`);
    }
    onCreated(created);
    return { status: "created" };
  }

  return { onCheckSimilarity: checkSimilarity, onCreate: createSubcategory };
}
