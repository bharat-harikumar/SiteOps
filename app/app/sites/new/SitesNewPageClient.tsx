"use client";

import { MapPinPlus } from 'lucide-react';
import { useState, type FormEvent } from "react";
import { useNavRouter } from '@/lib/nav/useNavRouter';
import { toast } from "sonner";
import { notifyError } from "@/lib/ui/toast";

import { can } from "@/lib/auth/capabilities";
import { refreshHome } from "@/lib/client/home";
import { requestJson } from "@/lib/http/client";
import { createIdempotencyKeys, IDEMPOTENCY_HEADER } from "@/lib/http/idempotencyKey";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";

type Supervisor = { userId: string; displayName: string };

type Props = {
  role: "Admin" | "Supervisor";
  supervisors: Supervisor[];
};

type CreatedSite = { siteId: string };

export function SitesNewPageClient({ role, supervisors }: Props) {
  const router = useNavRouter();
  // One Idempotency-Key per submission: a retry of the same data cannot save twice.
  const [idemKeys] = useState(createIdempotencyKeys);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [budget, setBudget] = useState("");
  const [currentPhase, setCurrentPhase] = useState("");
  const [supervisorId, setSupervisorId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !location.trim()) {
      toast.error("Name and location are required");
      return;
    }
    const budgetNum = Number(budget);
    if (!Number.isFinite(budgetNum) || budgetNum <= 0) {
      toast.error("Budget must be a positive number");
      return;
    }

    const payload: Record<string, unknown> = {
      name: name.trim(),
      location: location.trim(),
      budget: budgetNum,
    };
    if (currentPhase.trim()) payload.currentPhase = currentPhase.trim();
    if (can(role, "resource:manage_all") && supervisorId) payload.supervisorId = supervisorId;

    setSubmitting(true);
    const body = JSON.stringify(payload);
    const res = await requestJson<CreatedSite>("/api/sites", {
      method: "POST",
      headers: { "content-type": "application/json", [IDEMPOTENCY_HEADER]: idemKeys.keyFor(body) },
      body,
    });
    setSubmitting(false);

    if (!res.ok) {
      notifyError(res);
      return;
    }
    idemKeys.clear();
    void refreshHome();
    toast.success("Site created");
    router.replace(`/app/sites/${res.data.siteId}`);
  }

  return (
    <form onSubmit={handleSubmit} className="raised grid gap-card rounded-card p-card">
      <Field id="name" label="Name" required>
        <TextInput id="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={255} enterKeyHint="next" />
      </Field>
      <Field id="location" label="Location" required>
        <TextInput id="location" value={location} onChange={(e) => setLocation(e.target.value)} required maxLength={255} enterKeyHint="next" />
      </Field>
      <Field id="budget" label="Budget (₹)" required>
        <TextInput
          id="budget"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          required
          enterKeyHint="next"
        />
      </Field>
      <Field id="phase" label="Phase">
        <TextInput
          id="phase"
          value={currentPhase}
          onChange={(e) => setCurrentPhase(e.target.value)}
          placeholder="e.g. Foundation"
          maxLength={100}
          enterKeyHint="done"
        />
      </Field>
      {can(role, "resource:manage_all") && (
        <Field id="supervisor" label="Supervisor">
          <Select
            id="supervisor"
            value={supervisorId}
            onChange={setSupervisorId}
            options={[
              { value: "", label: "Assign to me" },
              ...supervisors.map((s) => ({ value: s.userId, label: s.displayName })),
            ]}
          />
        </Field>
      )}
      <Button type="submit" loading={submitting} icon={MapPinPlus} className="mt-1">
        {submitting ? "Creating…" : "Create site"}
      </Button>
    </form>
  );
}
