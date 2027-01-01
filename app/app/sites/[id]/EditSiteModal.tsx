"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Sheet } from "@/components/ui/Sheet";
import { refreshHome } from "@/lib/client/home";
import { requestJson } from "@/lib/http/client";
import { notifyError } from "@/lib/ui/toast";

import type { Site, Supervisor } from "./SiteDetailPageClient";

export function EditSiteModal({
  open,
  onClose,
  site,
  supervisors,
}: {
  open: boolean;
  onClose: () => void;
  site: Site;
  supervisors: Supervisor[];
}) {
  const formId = useId();
  const [saving, setSaving] = useState(false);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Edit site"
      footer={
        <>
          <Button variant="raised" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <EditSiteForm id={formId} site={site} supervisors={supervisors} onSaving={setSaving} onSaved={onClose} />
    </Sheet>
  );
}

// Mounted only while the sheet is open, so it always starts from the saved site.
function EditSiteForm({
  id,
  site,
  supervisors,
  onSaving,
  onSaved,
}: {
  id: string;
  site: Site;
  supervisors: Supervisor[];
  onSaving: (saving: boolean) => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(site.name);
  const [status, setStatus] = useState<Site["status"]>(site.status);
  const [budget, setBudget] = useState(site.budget ?? "");
  const [phase, setPhase] = useState(site.currentPhase ?? "");
  const [progress, setProgress] = useState(String(site.currentProgress ?? 0));
  const [supervisorId, setSupervisorId] = useState(site.supervisorId);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    const progressNum = Number(progress);
    if (!progress.trim() || !Number.isInteger(progressNum) || progressNum < 0 || progressNum > 100) {
      toast.error("Progress must be a whole number from 0 to 100");
      return;
    }
    const payload: Record<string, unknown> = {
      name: name.trim(),
      status,
      supervisorId,
      currentProgress: progressNum,
    };
    if (phase.trim()) payload.currentPhase = phase.trim();
    const budgetNum = Number(budget);
    if (budget && Number.isFinite(budgetNum) && budgetNum > 0) payload.budget = budgetNum;

    onSaving(true);
    const res = await requestJson(`/api/sites/${site.siteId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    onSaving(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success("Site updated");
    onSaved();
    void refreshHome();
    router.refresh();
  }

  return (
    <form id={id} onSubmit={save} noValidate className="grid gap-4">
      <Field id="edit-site-name" label="Name" required>
        <TextInput id="edit-site-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={255} />
      </Field>
      <Field id="edit-site-progress" label="Progress (%)" hint="How much of the work is done, from 0 to 100">
        <TextInput
          id="edit-site-progress"
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          step="1"
          value={progress}
          onChange={(e) => setProgress(e.target.value)}
        />
      </Field>
      <Field id="edit-site-phase" label="Phase">
        <TextInput id="edit-site-phase" value={phase} onChange={(e) => setPhase(e.target.value)} maxLength={100} />
      </Field>
      <Field id="edit-site-budget" label="Budget (₹)">
        <TextInput
          id="edit-site-budget"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
        />
      </Field>
      <Field id="edit-site-status" label="Status">
        <Select
          id="edit-site-status"
          value={status}
          onChange={(value) => setStatus(value as Site["status"])}
          options={["In Progress", "Blocked", "Completed"].map((v) => ({ value: v, label: v === "In Progress" ? "In progress" : v }))}
        />
      </Field>
      <Field id="edit-site-supervisor" label="Supervisor">
        <Select
          id="edit-site-supervisor"
          value={supervisorId}
          onChange={setSupervisorId}
          options={[
            ...(supervisors.length === 0 ? [{ value: site.supervisorId, label: "Current supervisor" }] : []),
            ...supervisors.map((s) => ({ value: s.userId, label: s.displayName })),
          ]}
        />
      </Field>
    </form>
  );
}
