"use client";

import { useState } from "react";

import { formatDeployed } from "@/components/operations/categoryView";
import { requestJson } from "@/lib/http/client";
import { isSplitLabourWorkType } from "@/lib/validation/schemas";
import type { LabourProgress } from "@/lib/db/queries/labourTargets";

type Props = { siteId: string; workType: string; initial: LabourProgress };

// "" → null (blank target); anything else is sent as a number and the API
// rejects non-integers / out-of-range values with a message shown inline.
const toPayload = (v: string) => (v.trim() === "" ? null : Number(v));
const toInput = (v: number | null) => (v == null ? "" : String(v));

function TargetInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-xs font-semibold text-slate-400">
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-standard mt-2 min-h-11 text-base"
      />
    </label>
  );
}

// People deployed (person-days, all dates) against the planned target for one
// labour work type, with an inline editor for the target. Split types show
// masons and helpers; every other type shows labour only.
export default function ManpowerProgress({ siteId, workType, initial }: Props) {
  const split = isSplitLabourWorkType(workType);
  const [target, setTarget] = useState({ workerTarget: initial.workerTarget, helperTarget: initial.helperTarget });
  const [editing, setEditing] = useState(false);
  const [worker, setWorker] = useState("");
  const [helper, setHelper] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasTarget = target.workerTarget != null || (split && target.helperTarget != null);

  function startEditing() {
    setWorker(toInput(target.workerTarget));
    setHelper(toInput(target.helperTarget));
    setError(null);
    setEditing(true);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      // requestJson, not raw fetch: it gives up after REQUEST_TIMEOUT_MS so a
      // stalled connection cannot leave the button on "Saving…".
      const res = await requestJson<{ target: typeof target }>(`/api/sites/${siteId}/labour-target`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workType, workerTarget: toPayload(worker), helperTarget: split ? toPayload(helper) : null }),
      });
      if (!res.ok) {
        setError(
          res.kind === "network_error"
            ? "Could not save the target. Check your connection and try again."
            : res.message || "Could not save the target. Try again.",
        );
        return;
      }
      setTarget(res.data.target);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-4 pt-4 border-t border-white/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-sm font-semibold text-slate-200">
            {split ? "Masons" : "Labour"} deployed: {formatDeployed(initial.workers, target.workerTarget)}
          </p>
          {split ? (
            <p className="text-sm font-semibold text-slate-200">
              Helpers deployed: {formatDeployed(initial.helpers, target.helperTarget)}
            </p>
          ) : null}
          <p className="text-xs font-medium text-slate-500">counted per day, all dates</p>
        </div>
        {!editing ? (
          <button type="button" onClick={startEditing} className="btn-secondary min-h-11 px-4 text-xs">
            {hasTarget ? "Edit target" : "Set target"}
          </button>
        ) : null}
      </div>

      {editing ? (
        <div className="mt-4 space-y-3">
          <div className={split ? "grid grid-cols-2 gap-3" : undefined}>
            <TargetInput label={split ? "Mason target" : "Labour target"} value={worker} onChange={setWorker} />
            {split ? <TargetInput label="Helper target" value={helper} onChange={setHelper} /> : null}
          </div>
          {error ? (
            <p role="alert" className="text-xs font-semibold text-red-400">{error}</p>
          ) : null}
          <div className="flex gap-3">
            <button type="button" onClick={save} disabled={saving} className="btn-primary min-h-11 px-5 text-xs">
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={saving}
              className="btn-secondary min-h-11 px-5 text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
