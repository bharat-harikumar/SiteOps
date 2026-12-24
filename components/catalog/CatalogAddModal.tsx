"use client";

import { useEffect, useId, useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { addCtaLabel } from "@/lib/catalog/addCta";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";

export type CatalogSimilarityCandidate = {
  id: string;
  name: string;
  score: number;
  band: "high" | "medium";
};

// Result of an attempted create, returned by the caller's onCreate:
// - created: persisted; modal closes.
// - needs_override: a similar item exists; show suggestions + "Create anyway".
// - error: caller surfaced its own error; keep the modal open.
export type CatalogCreateResult =
  | { status: "created" }
  | { status: "needs_override"; candidates: CatalogSimilarityCandidate[] }
  | { status: "error" };

type Props = {
  // Contextual noun, e.g. "Work Type" -> "Add Work Type" / "Create Work Type".
  noun: string;
  disabled?: boolean;
  withRemark?: boolean;
  // Short filled "Add" trigger (catalog list header) vs a text link with the noun (default).
  solid?: boolean;
  // Debounced live similarity check as the admin types (optional).
  onCheckSimilarity?: (name: string) => Promise<{ requiresReview: boolean } | null>;
  onCreate: (input: {
    name: string;
    remark: string | null;
    override: boolean;
  }) => Promise<CatalogCreateResult>;
  // Give `open` to drive the sheet from outside: no trigger button is rendered,
  // and onClose is called on cancel and after a successful create.
  open?: boolean;
  onClose?: () => void;
};

export function CatalogAddModal({ noun, disabled, withRemark, solid, onCheckSimilarity, onCreate, open, onClose }: Props) {
  const [ownOpen, setOwnOpen] = useState(false);
  const controlled = open !== undefined;
  const [name, setName] = useState("");
  const [remark, setRemark] = useState("");
  const [creating, setCreating] = useState(false);
  const [requiresReview, setRequiresReview] = useState(false);
  const [confirmOverride, setConfirmOverride] = useState<CatalogSimilarityCandidate[] | null>(null);

  function reset() {
    setName("");
    setRemark("");
    setRequiresReview(false);
    setConfirmOverride(null);
  }

  function close() {
    setOwnOpen(false);
    reset();
    onClose?.();
  }

  // Typing is local; the similarity POST waits for the name to settle. The prop
  // has always been documented as debounced, but the call used to run straight
  // out of onChange — one request per keystroke, inherited by every consumer of
  // this modal. 180 ms matches the global search debounce.
  function handleNameChange(next: string) {
    setName(next);
    setConfirmOverride(null);
  }

  const debouncedName = useDebouncedValue(name, 180);
  useEffect(() => {
    if (!onCheckSimilarity) return;
    const trimmed = debouncedName.trim();
    // Clearing the field clears the hint rather than leaving the previous
    // name's verdict on screen.
    if (!trimmed) {
      setRequiresReview(false);
      return;
    }
    let cancelled = false;
    void onCheckSimilarity(trimmed).then((result) => {
      // A reply that arrives after the name moved on must not overwrite the
      // newer verdict.
      if (!cancelled) setRequiresReview(Boolean(result?.requiresReview));
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedName]);

  async function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed || creating) return;
    setCreating(true);
    const result = await onCreate({
      name: trimmed,
      remark: withRemark ? remark.trim() || null : null,
      override: Boolean(confirmOverride?.length),
    });
    setCreating(false);

    if (result.status === "created") {
      close();
      return;
    }
    if (result.status === "needs_override") {
      setConfirmOverride(result.candidates);
    }
    // error: leave the modal open; caller already surfaced the message.
  }

  const thing = noun.toLowerCase();
  const formId = useId();

  return (
    <>
      {controlled ? null : (
        <Button
          variant={solid ? "solid" : "link"}
          size="sm"
          icon={Plus}
          disabled={disabled}
          aria-label={solid ? addCtaLabel(thing) : undefined}
          onClick={() => setOwnOpen(true)}
        >
          {solid ? "Add" : addCtaLabel(thing)}
        </Button>
      )}

      <Sheet
        open={open ?? ownOpen}
        onClose={close}
        title={addCtaLabel(thing)}
        layer="modal"
        footer={
          <>
            <Button variant="raised" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form={formId} loading={creating} disabled={!name.trim()}>
              {confirmOverride?.length ? "Add anyway" : addCtaLabel(thing)}
            </Button>
          </>
        }
      >
        <form
          id={formId}
          className="grid gap-card"
          onSubmit={(event) => {
            // This sheet can sit inside another form; React would bubble the submit to it.
            event.preventDefault();
            event.stopPropagation();
            void handleCreate();
          }}
        >
          <Field id={`${formId}-name`} label="Name">
            <TextInput id={`${formId}-name`} value={name} onChange={(e) => handleNameChange(e.target.value)} />
          </Field>

          {withRemark ? (
            <Field id={`${formId}-remark`} label="Remark (optional)">
              <TextInput id={`${formId}-remark`} value={remark} onChange={(e) => setRemark(e.target.value)} />
            </Field>
          ) : null}

          {confirmOverride?.length ? (
            <div role="alert" className="rounded-row bg-warning-soft px-4 py-3 text-warning">
              <p className="text-sm font-semibold">Already there with a similar name</p>
              <p className="mt-1 text-sm [overflow-wrap:anywhere]">
                {confirmOverride.slice(0, 4).map((item) => item.name).join(", ")}
              </p>
            </div>
          ) : null}

          {requiresReview && !confirmOverride?.length ? (
            <p role="status" className="text-sm font-medium text-warning">
              This looks like one already there. An admin will check it.
            </p>
          ) : null}
        </form>
      </Sheet>
    </>
  );
}
