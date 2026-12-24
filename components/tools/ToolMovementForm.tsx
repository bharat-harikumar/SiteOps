"use client";

import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { CountInput } from "@/components/ui/CountInput";
import { Field, TextArea } from "@/components/ui/Field";
import { ErrorNotice } from "@/components/ui/page-primitives";
import { Select } from "@/components/ui/Select";
import { Sheet } from "@/components/ui/Sheet";
import type { ClientResult } from "@/lib/http/client";
import { friendlyErrorMessage } from "@/lib/ui/toastMessages";
import {
  movementOutcome,
  movementSentence,
  quantityError,
  type MovementActionName,
} from "./movementFormState";

export type MovementOperation = { action: MovementActionName; toolId?: string };
export type MovementToolChoice = {
  toolId: string;
  name: string;
  version: number;
  available: number;
};
export type MovementDraft = {
  toolId: string;
  expectedVersion: number;
  quantity: number;
  targetSiteId: string;
  note?: string;
};
export type MovementSaveResult = ClientResult<{ status?: string }> & {
  refreshFailed?: boolean;
};
const TITLES: Record<MovementActionName, string> = {
  send: "Send to site",
  receive: "Receive from godown",
  return: "Return to godown",
  transfer: "Transfer to another site",
  add: "Add stock",
  remove: "Remove damaged or lost",
};
const VERBS: Record<MovementActionName, string> = {
  send: "Send",
  receive: "Receive",
  return: "Return",
  transfer: "Transfer",
  add: "Add",
  remove: "Remove",
};

export function ToolMovementForm({
  operation,
  tools,
  sites,
  siteName = "This site",
  loading = false,
  error = false,
  onRetry,
  onSubmit,
  onRefresh,
  onClose,
}: {
  operation: MovementOperation | null;
  tools: MovementToolChoice[];
  sites: { siteId: string; name: string }[];
  siteName?: string;
  loading?: boolean;
  error?: boolean;
  onRetry: () => void;
  onSubmit: (draft: MovementDraft) => Promise<MovementSaveResult>;
  onRefresh: () => Promise<boolean>;
  onClose: () => void;
}) {
  const id = useId();
  const [selectedId, setSelectedId] = useState("");
  const [reviewed, setReviewed] = useState<{
    toolId: string;
    version: number;
  } | null>(null);
  const [targetId, setTargetId] = useState("");
  const [rawQty, setRawQty] = useState("1");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [needsReview, setNeedsReview] = useState(false);
  const [reviewReady, setReviewReady] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const latch = useRef(false);
  const session = useRef({ operation, id: 0 });
  if (session.current.operation !== operation) {
    session.current = { operation, id: session.current.id + 1 };
  }
  const openingId = session.current.id;
  const action = operation?.action ?? "send";
  const selected = tools.find(
    (tool) => tool.toolId === (operation?.toolId || selectedId),
  );
  const reviewedVersion =
    reviewed?.toolId === selected?.toolId
      ? reviewed?.version
      : selected?.version;
  const changed = selected && reviewedVersion !== selected.version;
  const pickDestination = action === "send" || action === "transfer";
  const target = sites.find((site) => site.siteId === targetId);
  const from =
    action === "return" || action === "transfer" ? siteName : "Godown";
  const to = pickDestination
    ? (target?.name ?? "a site")
    : action === "receive"
      ? siteName
      : "Godown";
  const qtyError = quantityError(rawQty, selected?.available ?? 0);
  const sentence = selected
    ? movementSentence(action, selected.name, Number(rawQty) || 0, from, to)
    : "";

  useEffect(() => {
    setSelectedId(operation?.toolId ?? "");
    const tool = tools.find((item) => item.toolId === operation?.toolId);
    setReviewed(tool ? { toolId: tool.toolId, version: tool.version } : null);
    setTargetId("");
    setRawQty("1");
    setNote("");
    setMessage("");
    setNeedsReview(false);
    setReviewReady(false);
    setUncertain(false);
    setRefreshing(false);
    // Freeze the reviewed version for this action; a background refresh must
    // not silently turn the user's old intent into a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openingId]);

  async function refresh(requestSession = session.current.id) {
    setRefreshing(true);
    try {
      const ok = await onRefresh();
      if (!ok && session.current.id === requestSession)
        setMessage("Couldn't refresh stock. Try checking again before saving.");
      return ok;
    } catch {
      if (session.current.id === requestSession)
        setMessage("Couldn't refresh stock. Try checking again before saving.");
      return false;
    } finally {
      if (session.current.id === requestSession) setRefreshing(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (
      latch.current ||
      !selected ||
      qtyError ||
      (pickDestination && !target) ||
      needsReview ||
      changed ||
      uncertain ||
      reviewedVersion === undefined
    )
      return;
    latch.current = true;
    const requestSession = session.current.id;
    setBusy(true);
    setMessage("");
    try {
      const result = await onSubmit({
        toolId: selected.toolId,
        expectedVersion: reviewedVersion,
        quantity: Number(rawQty),
        targetSiteId: targetId,
        note: note.trim() || undefined,
      });
      const outcome = movementOutcome(result);
      if (session.current.id !== requestSession) {
        if (outcome === "saved") toast.success(sentence);
        else
          toast.warning(
            "Check stock and history to confirm your previous movement.",
          );
        return;
      }
      if (outcome === "saved") {
        toast.success(sentence);
        if (result.refreshFailed)
          toast.warning(
            "Saved; couldn't refresh the latest stock. Refresh before your next movement.",
          );
        onClose();
      } else if (outcome === "unknown") {
        setUncertain(true);
        setMessage(
          "We couldn't confirm the result. Check the latest stock and history before trying again.",
        );
      } else if (outcome === "review") {
        setNeedsReview(true);
        setMessage(
          result.ok
            ? "Stock changed. Review the latest quantity before saving."
            : friendlyErrorMessage(result.code, result.message),
        );
        const fresh = await refresh(requestSession);
        if (session.current.id === requestSession) setReviewReady(fresh);
      } else {
        setMessage(
          result.ok
            ? "Couldn't save this movement."
            : friendlyErrorMessage(result.code, result.message),
        );
      }
    } catch {
      if (session.current.id === requestSession) {
        setUncertain(true);
        setMessage(
          "We couldn't confirm the result. Check the latest stock and history before trying again.",
        );
      } else
        toast.warning(
          "Check stock and history to confirm your previous movement.",
        );
    } finally {
      latch.current = false;
      setBusy(false);
    }
  }

  const locked = busy || uncertain;
  const blocked =
    busy ||
    refreshing ||
    !selected ||
    Boolean(qtyError) ||
    (pickDestination && !target) ||
    needsReview ||
    Boolean(changed) ||
    uncertain;

  return (
    <Sheet
      open={operation !== null}
      onClose={onClose}
      closeLabel="Close movement"
      title={TITLES[action]}
      description={action === "add" || action === "remove" ? "Company godown" : `${from} to ${to}`}
      footer={
        !loading &&
        !error && (
          <Button type="submit" form={`${id}-form`} disabled={blocked} loading={busy} className="w-full min-w-0 [overflow-wrap:anywhere]">
            {selected && !qtyError ? `${VERBS[action]} ${Number(rawQty)} × ${selected.name}` : TITLES[action]}
          </Button>
        )
      }
    >
      <form id={`${id}-form`} onSubmit={(event) => void submit(event)} noValidate>
        {loading ? (
          <p role="status" className="py-4 text-sm text-ink-muted">
            Loading available tools…
          </p>
        ) : error ? (
          <ErrorNotice message="Couldn't load the latest choices" onRetry={onRetry} />
        ) : (
          <div className="grid gap-4.5">
            {operation?.toolId ? (
              <p className="text-lg font-medium leading-tight [overflow-wrap:anywhere]">
                {selected?.name ?? "This tool is no longer available here."}
              </p>
            ) : (
              <Field id={`${id}-tool`} label="Tool">
                <Select
                  id={`${id}-tool`}
                  value={selectedId}
                  disabled={locked}
                  onChange={(next) => {
                    const tool = tools.find((item) => item.toolId === next);
                    setSelectedId(next);
                    setReviewed(tool ? { toolId: tool.toolId, version: tool.version } : null);
                    setNeedsReview(false);
                    setMessage("");
                  }}
                  options={[
                    { value: "", label: "Choose a tool" },
                    ...tools.map((tool) => ({ value: tool.toolId, label: `${tool.name}, ${tool.available} available` })),
                  ]}
                />
              </Field>
            )}
            {tools.length === 0 && <p className="text-sm text-ink-muted">No tools available in godown</p>}
            {pickDestination && (
              <Field
                id={`${id}-site`}
                label="Destination site"
                hint={sites.length === 0 ? "There is no other site to send to" : undefined}
              >
                <Select
                  id={`${id}-site`}
                  value={targetId}
                  disabled={locked}
                  onChange={setTargetId}
                  options={[
                    { value: "", label: "Choose a site" },
                    ...sites.map((site) => ({ value: site.siteId, label: site.name })),
                  ]}
                />
              </Field>
            )}
            {selected && (
              <div>
                <CountInput
                  id={`${id}-qty`}
                  label="Quantity"
                  value={rawQty}
                  onChange={setRawQty}
                  rules={{ min: 1, max: selected.available, step: 1 }}
                  disabled={locked}
                  error={qtyError}
                />
                <p className="mt-1.5 text-sm text-ink-muted">
                  {selected.available.toLocaleString("en-IN")} available{action === "add" ? " to add" : ""}
                </p>
              </div>
            )}
            <Field id={`${id}-note`} label="Note (optional)">
              <TextArea
                id={`${id}-note`}
                rows={2}
                value={note}
                maxLength={500}
                disabled={locked}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Sent with the driver, for example"
              />
            </Field>
            {message && (
              <p role="alert" className="rounded-control bg-warning-soft px-4 py-3 text-sm font-medium text-warning">
                {message}
              </p>
            )}
            {(needsReview || changed) && !uncertain && (
              <div className="grid justify-items-start gap-2 text-sm text-warning">
                <p>Review the latest stock before saving this movement</p>
                <Button
                  size="sm"
                  variant="raised"
                  disabled={busy || refreshing || !selected || (needsReview && !reviewReady)}
                  onClick={() => {
                    if (!selected) return;
                    // Acknowledge exactly the balance currently displayed.
                    // Any subsequent change is still rejected by its version.
                    setReviewed({ toolId: selected.toolId, version: selected.version });
                    setNeedsReview(false);
                    setMessage("");
                  }}
                >
                  {refreshing ? "Refreshing…" : "Review updated stock"}
                </Button>
                {needsReview && !reviewReady && (
                  <Button
                    variant="link"
                    disabled={busy || refreshing}
                    onClick={async () => {
                      const requestSession = session.current.id;
                      const ok = await refresh(requestSession);
                      if (session.current.id === requestSession) setReviewReady(ok);
                    }}
                  >
                    Refresh stock
                  </Button>
                )}
              </div>
            )}
            {uncertain && (
              <div className="grid justify-items-start text-sm text-ink-muted">
                <Button variant="link" disabled={refreshing} onClick={() => void refresh()}>
                  {refreshing ? "Checking…" : "Check latest stock"}
                </Button>
                <p>Close this form and check the movement history before recording it again.</p>
              </div>
            )}
            {selected && !qtyError && (
              <p className="rounded-control bg-accent-soft px-4 py-3 text-sm [overflow-wrap:anywhere]">{sentence}</p>
            )}
          </div>
        )}
      </form>
    </Sheet>
  );
}
