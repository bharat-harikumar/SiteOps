"use client";

import { useState } from "react";
import { toast } from "sonner";

import type { CatalogCreateResult } from "@/components/catalog/CatalogAddModal";
import type { CatalogOverviewList, CatalogOverviewOperation } from "@/lib/catalog/overview";
import { requestJson } from "@/lib/http/client";
import { useApiResult } from "@/lib/http/useApiQuery";
import { notifyError } from "@/lib/ui/toast";

import { useLastData } from "./useLastData";

type OverviewResponse = { operations: CatalogOverviewOperation[] };

type SimilarCandidate = { id: string; name: string; score: number; band: "high" | "medium" };

export type CatalogItem = CatalogOverviewList["items"][number];

/** The overview and every change to it. */
export function useCatalogOverview() {
  const { data: result, mutate, isLoading } = useApiResult<OverviewResponse>("/api/admin/catalog");
  const data = useLastData(result);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string; noun: string } | null>(null);
  const [mergeState, setMergeState] = useState<{ source: CatalogItem; list: CatalogOverviewList } | null>(null);

  // Apply a change to the cached overview without refetching. `revalidate: false`
  // is deliberate: the server response for these PATCHes carries no information
  // the client does not already have, and the underlying aggregate is a full
  // scan of every entry table.
  async function applyLocal(update: (ops: CatalogOverviewOperation[]) => CatalogOverviewOperation[]) {
    await mutate(
      (current) =>
        current && current.ok
          ? { ...current, data: { ...current.data, operations: update(current.data.operations) } }
          : current,
      { revalidate: false },
    );
  }

  // Map every item in every list through `fn`, preserving structure.
  function mapItems(
    ops: CatalogOverviewOperation[],
    fn: (item: CatalogItem) => CatalogItem,
  ): CatalogOverviewOperation[] {
    return ops.map((op) => ({
      ...op,
      lists: op.lists.map((l) => ({ ...l, items: l.items.map(fn) })),
    }));
  }

  async function toggleActive(item: CatalogItem) {
    const nextActive = !item.isActive;
    // Optimistic flip first so the row responds instantly on a slow site link.
    await applyLocal((ops) =>
      mapItems(ops, (i) => (i.subcategoryId === item.subcategoryId ? { ...i, isActive: nextActive } : i)),
    );

    setBusyId(item.subcategoryId);
    const res = await requestJson(`/api/forms/subcategories/${item.subcategoryId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: nextActive }),
    });
    setBusyId(null);

    if (!res.ok) {
      notifyError(res);
      // Roll back by revalidating — the server is the truth and we just learned
      // our optimistic guess was wrong.
      await mutate();
      return;
    }
    toast.success(`${item.isActive ? "Deactivated" : "Activated"} "${item.name}"`);
  }

  async function submitRename(next: string) {
    if (!renameTarget) return false;
    const target = renameTarget;
    await applyLocal((ops) =>
      mapItems(ops, (i) => (i.subcategoryId === target.id ? { ...i, name: next } : i)),
    );

    setBusyId(target.id);
    const res = await requestJson(`/api/forms/subcategories/${target.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: next }),
    });
    setBusyId(null);

    if (!res.ok) {
      notifyError(res);
      await mutate();
      return false;
    }
    toast.success(`Renamed to "${next}"`);
    return true;
  }

  // `shown` is the list as it is on screen: with inactive items hidden, "up" means above the visible neighbour.
  async function reorder(list: CatalogOverviewList, shown: CatalogItem[], index: number, direction: -1 | 1) {
    const a = shown[index];
    const b = shown[index + direction];
    if (!a || !b) return;
    const aOrder = a.sortOrder;
    const bOrder = b.sortOrder === aOrder ? aOrder + direction : b.sortOrder;

    await applyLocal((ops) =>
      ops.map((op) => ({
        ...op,
        lists: op.lists.map((l) =>
          l.key !== list.key
            ? l
            : {
                ...l,
                items: l.items
                  .map((i) =>
                    i.subcategoryId === a.subcategoryId
                      ? { ...i, sortOrder: bOrder }
                      : i.subcategoryId === b.subcategoryId
                        ? { ...i, sortOrder: aOrder }
                        : i,
                  )
                  // Mirrors buildCatalogOverview's ordering exactly, so the row
                  // does not jump on the next revalidation.
                  .sort((x, y) => x.sortOrder - y.sortOrder || x.name.localeCompare(y.name)),
              },
        ),
      })),
    );

    setBusyId(a.subcategoryId);
    // Parallel, not sequential: one arrow tap used to cost three round-trips.
    const [ok1, ok2] = await Promise.all([
      requestJson(`/api/forms/subcategories/${a.subcategoryId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sortOrder: bOrder }),
      }),
      requestJson(`/api/forms/subcategories/${b.subcategoryId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sortOrder: aOrder }),
      }),
    ]);
    setBusyId(null);

    // Partial failure leaves the two rows inconsistent — revalidate so the UI
    // shows what the database actually holds rather than our optimistic guess.
    if (!ok1.ok || !ok2.ok) {
      notifyError(ok1.ok ? ok2 : ok1);
      await mutate();
    }
  }

  async function submitMerge(targetId: string) {
    if (!mergeState) return false;
    setBusyId(targetId);
    const res = await requestJson("/api/admin/catalog/merge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sourceId: mergeState.source.subcategoryId, targetId }),
    });
    setBusyId(null);
    if (!res.ok) {
      notifyError(res);
      return false;
    }
    const targetName = mergeState.list.items.find((i) => i.subcategoryId === targetId)?.name ?? "target";
    toast.success(`Merged "${mergeState.source.name}" into "${targetName}"`);
    // Full revalidate: a merge moves usage counts between rows — the client has
    // no way to compute the resulting counts.
    await mutate();
    return true;
  }

  function makeCheckSimilarity(categoryId: string | null) {
    return async (name: string) => {
      if (!categoryId) return null;
      const res = await requestJson<{ requiresReview: boolean }>("/api/forms/subcategories/similar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, categoryId }),
      });
      return res.ok ? { requiresReview: res.data.requiresReview } : null;
    };
  }

  function makeCreate(categoryId: string | null, noun: string) {
    return async ({
      name,
      remark,
      override,
    }: {
      name: string;
      remark: string | null;
      override: boolean;
    }): Promise<CatalogCreateResult> => {
      if (!categoryId) return { status: "error" };
      const res = await requestJson<{ name: string }>("/api/forms/subcategories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, categoryId, overrideDuplicateWarning: override, remarks: remark ?? undefined }),
      });
      if (!res.ok) {
        if (res.status === 409) {
          const details = res.details as { candidates?: SimilarCandidate[]; requiresReview?: boolean } | undefined;
          if (details?.requiresReview && details.candidates?.length) {
            return { status: "needs_override", candidates: details.candidates };
          }
        }
        notifyError(res);
        return { status: "error" };
      }
      toast.success(`Added ${noun} "${res.data.name}"`);
      // Full revalidate: the server assigns the id and may return a
      // review-pending state we cannot predict client-side.
      await mutate();
      return { status: "created" };
    };
  }

  return {
    operations: data?.operations,
    failed: result && !result.ok,
    isLoading,
    retry: () => void mutate(),
    busyId,
    renameTarget,
    setRenameTarget,
    mergeState,
    setMergeState,
    toggleActive,
    submitRename,
    reorder,
    submitMerge,
    makeCheckSimilarity,
    makeCreate,
  };
}
