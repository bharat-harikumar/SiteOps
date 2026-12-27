"use client";

import { toast } from "sonner";

import { requestJson } from "@/lib/http/client";
import { IDEMPOTENCY_HEADER, newIdempotencyKey } from "@/lib/http/idempotencyKey";
import { afterDismiss } from "@/lib/nav/backDismiss";
import type { StageEntry } from "@/lib/stages/progress";
import { confirmDialog } from "@/lib/ui/confirm";
import { notifyError } from "@/lib/ui/toast";

const json = { "content-type": "application/json" };

export const saveStageList = (siteId: string, stages: StageEntry[], noStages = false) =>
  requestJson(`/api/sites/${siteId}/stage-list`, { method: "PUT", headers: json, body: JSON.stringify({ stages, noStages }) });

/** `queued` instead of the rest when the phone kept it for later. */
export type StageFinishedReply = { saved?: boolean; offerCompleted?: boolean; queued?: boolean };

export const saveStageFinished = (siteId: string, change: StageEntry) =>
  requestJson<StageFinishedReply>(`/api/sites/${siteId}/stage-finished`, {
    method: "POST",
    // The key lets the service worker keep it without signal.
    headers: { ...json, [IDEMPOTENCY_HEADER]: newIdempotencyKey() },
    body: JSON.stringify(change),
  });

/** Every stage is finished: ask whether the site is too. Resolves when it is safe to change page. */
export async function offerSiteCompleted(siteId: string): Promise<void> {
  const yes = await confirmDialog({
    title: "All stages are finished",
    message: "Mark the site completed?",
    confirmLabel: "Mark completed",
    cancelLabel: "Not yet",
  });
  await new Promise<void>((resolve) => afterDismiss(window, resolve));
  if (!yes) return;
  const res = await requestJson(`/api/sites/${siteId}`, { method: "PATCH", headers: json, body: JSON.stringify({ status: "Completed" }) });
  if (res.ok) toast.success("Site marked completed");
  else notifyError(res);
}
