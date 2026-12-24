"use client";

import { useState } from "react";

import { formatDeployed } from "@/components/operations/categoryView";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Card } from "@/components/ui/Surface";
import { Dial } from "@/components/ui/marks/Dial";
import { ErrorNotice, SectionHeading } from "@/components/ui/page-primitives";
import { requestJson } from "@/lib/http/client";
import { isSplitLabourWorkType } from "@/lib/validation/schemas";
import type { LabourProgress } from "@/lib/db/queries/labourTargets";

type Props = { siteId: string; workType: string; initial: LabourProgress };

// "" → null (blank target); anything else is sent as a number and the API
// rejects non-integers / out-of-range values with a message shown inline.
const toPayload = (v: string) => (v.trim() === "" ? null : Number(v));
const toInput = (v: number | null) => (v == null ? "" : String(v));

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

  const roles = split
    ? [
        { name: "Masons", one: "Mason", deployed: initial.workers, target: target.workerTarget, value: worker, onChange: setWorker },
        { name: "Helpers", one: "Helper", deployed: initial.helpers, target: target.helperTarget, value: helper, onChange: setHelper },
      ]
    : [{ name: "Labour", one: "Labour", deployed: initial.workers, target: target.workerTarget, value: worker, onChange: setWorker }];

  return (
    <Card>
      <SectionHeading
        aside={
          <Button variant="link" onClick={startEditing}>
            {hasTarget ? "Edit target" : "Set target"}
          </Button>
        }
      >
        {workType} crew
      </SectionHeading>
      <div className={`mt-2.5 grid gap-4 text-center ${split ? "grid-cols-2" : ""}`}>
        {roles.map(({ name, deployed, target: planned }) => (
          <div key={name}>
            {planned ? (
              <div className={split ? "" : "mx-auto max-w-42"}>
                <Dial
                  percent={(deployed / planned) * 100}
                  value={deployed.toLocaleString("en-IN")}
                  caption={`of ${planned.toLocaleString("en-IN")}`}
                  label={`${name} deployed: ${formatDeployed(deployed, planned)}`}
                />
              </div>
            ) : (
              <p className="num py-2 text-[2.375rem] font-medium leading-none tracking-tight">
                <span aria-hidden="true">{deployed.toLocaleString("en-IN")}</span>
                <span className="sr-only">
                  {name} deployed: {formatDeployed(deployed, planned)}
                </span>
              </p>
            )}
            <p className="mt-3 font-semibold leading-tight">{name}</p>
            <p className="text-sm text-ink-muted">{toGo(deployed, planned)}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-ink-muted">counted per day, all dates</p>

      <Sheet
        open={editing}
        onClose={() => setEditing(false)}
        title={`${workType} target`}
        description="How many you expect to need in all, adding up every day. Leave it empty for no target."
        footer={
          <>
            <Button variant="raised" disabled={saving} onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button loading={saving} onClick={() => void save()}>
              Save target
            </Button>
          </>
        }
      >
        <div className="grid gap-card">
          <div className={split ? "grid grid-cols-2 gap-3" : ""}>
            {roles.map(({ name, one, value, onChange }) => (
              <Field key={name} id={`target-${name}`} label={`${one} target`}>
                <TextInput
                  id={`target-${name}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={value}
                  onChange={(event) => onChange(event.target.value)}
                />
              </Field>
            ))}
          </div>
          {error && <ErrorNotice message={error} />}
        </div>
      </Sheet>
    </Card>
  );
}

function toGo(deployed: number, target: number | null): string {
  if (!target) return "No target";
  if (deployed === target) return "Target met";
  const gap = Math.abs(target - deployed).toLocaleString("en-IN");
  return deployed < target ? `${gap} to go` : `${gap} over`;
}
