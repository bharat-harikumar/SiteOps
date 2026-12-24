"use client";

import { useState } from "react";

import { requestJson } from "@/lib/http/client";
import { useApiQuery } from "@/lib/http/useApiQuery";
import { toastClientError, toastSuccess } from "@/lib/ui/toast";

export type Decision = "Approved" | "Declined";
export type RequestStatus = "Pending" | Decision;

/**
 * A list of requests to approve or decline. The answer shows at once and is
 * taken back if the server refuses it; a failed refresh keeps the list on screen.
 */
export function useReviewQueue<T extends { status: RequestStatus }>(
  endpoint: string,
  initial: T[],
  idOf: (item: T) => string,
) {
  const { data, error, mutate } = useApiQuery<T[]>(endpoint, { fallbackData: initial });
  const [savingId, setSavingId] = useState<string | null>(null);
  const items = data ?? initial;

  async function review(id: string, status: Decision, extra?: Record<string, unknown>) {
    const decided = (list: T[] = []) => list.map((item) => (idOf(item) === id ? { ...item, status } : item));
    setSavingId(id);
    await mutate(
      async (current) => {
        const result = await requestJson(`${endpoint}/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, ...extra }),
        });
        if (!result.ok) {
          toastClientError(result);
          throw new Error(result.message);
        }
        toastSuccess(status);
        return decided(current);
      },
      { optimisticData: decided, rollbackOnError: true, throwOnError: false },
    );
    setSavingId(null);
  }

  return {
    pending: items.filter((item) => item.status === "Pending"),
    decided: items.filter((item) => item.status !== "Pending"),
    failed: Boolean(error),
    reload: () => void mutate(),
    savingId,
    review,
  };
}
