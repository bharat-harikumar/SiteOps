"use client";

import { Check } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavRouter } from '@/lib/nav/useNavRouter';
import { toast } from "sonner";

import { refreshHome } from "@/lib/client/home";
import { requestJson } from "@/lib/http/client";
import { IDEMPOTENCY_HEADER } from "@/lib/http/idempotencyKey";
import { useApiResult } from "@/lib/http/useApiQuery";
import { friendlyErrorMessage } from "@/lib/ui/toastMessages";
import { Button } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { Field, TextInput } from "@/components/ui/Field";
import { EmptyState, ErrorNotice, PageStack, Skeleton } from "@/components/ui/page-primitives";
import { Select } from "@/components/ui/Select";
import { Card } from "@/components/ui/Surface";
import { isQueuedReply } from "@/lib/pwa/outbox";
import type { Draft } from "@/lib/ui/draft";
import { useLocalToday } from "@/lib/ui/useLocalToday";

import { FormSession } from "./FormSession";

// Entry form for custom ("dynamic") categories — those not in the static
// entryFieldRegistry. The form is driven by the category's approved
// field_definitions and submits one /api/entries/dynamic request per field.

type FieldDefinition = {
  fieldDefinitionId: string;
  label: string;
  fieldType: "Number" | "Text" | "Dropdown";
  unit: string | null;
  options: unknown;
};

type CategoryTree = {
  categoryId: string;
  name: string;
  subcategories: Array<{
    subcategoryId: string;
    name: string;
    fields: FieldDefinition[];
  }>;
};

type Props = {
  categoryId: string;
  categoryName: string;
  siteId?: string;
};

type Typed = { date: string; values: Record<string, string> };

export function DynamicEntryForm(props: Props) {
  const { categoryId, siteId } = props;
  return (
    <FormSession<Typed> draftKey={`entry:${categoryId}:${siteId ?? ""}`}>
      {({ draft, onKept }) => <FilledForm {...props} draft={draft} onKept={() => onKept(siteId)} />}
    </FormSession>
  );
}

function FilledForm({ categoryId, categoryName, siteId, draft, onKept }: Props & { draft: Draft<Typed>; onKept: () => void }) {
  const router = useNavRouter();
  const today = useLocalToday();
  const [date, setDate] = useState(draft.value?.date ?? "");
  useEffect(() => {
    if (today) setDate((current) => current || today);
  }, [today]);
  const [values, setValues] = useState<Record<string, string>>(draft.value?.values ?? {});
  useEffect(() => {
    if (Object.values(values).some(Boolean)) draft.save({ date, values });
  }, [draft, date, values]);
  const [submitting, setSubmitting] = useState(false);

  // Cached category tree (dedupes + instant on revisit). Field definitions are
  // flattened across every subcategory; `fields === null` means still loading.
  const { data: treeResult, mutate } = useApiResult<CategoryTree>(`/api/forms/categories/${categoryId}`);
  const fields = useMemo<FieldDefinition[] | null>(() => {
    if (!treeResult) return null;
    if (!treeResult.ok) return [];
    return (treeResult.data.subcategories ?? []).flatMap((s) => s.fields ?? []);
  }, [treeResult]);

  function setValue(id: string, v: string) {
    setValues((s) => ({ ...s, [id]: v }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!siteId) {
      toast.error("Site is required");
      return;
    }
    if (!fields || fields.length === 0) return;
    if (!date) {
      toast.error("Date is required");
      return;
    }

    // Only submit fields the user actually filled in.
    const filled = fields
      .map((field) => ({ field, raw: (values[field.fieldDefinitionId] ?? "").trim() }))
      .filter((x) => x.raw !== "");

    if (filled.length === 0) {
      toast.error("Fill in at least one field");
      return;
    }

    for (const { field, raw } of filled) {
      if (field.fieldType === "Number" && !Number.isFinite(Number(raw))) {
        toast.error(`${field.label} must be a number`);
        return;
      }
    }

    setSubmitting(true);
    // No cross-field transaction: each field is its own generic_entries row.
    // Submit sequentially and report partial success if one fails.
    let created = 0;
    let kept = false;
    for (const { field, raw } of filled) {
      const value = field.fieldType === "Number" ? Number(raw) : raw;
      const body = JSON.stringify({
        siteId,
        date,
        fieldDefinitionId: field.fieldDefinitionId,
        value,
      });
      // Per-field key: after a partial failure, retrying skips the fields
      // already saved (the server returns them) instead of duplicating them.
      const res = await requestJson("/api/entries/dynamic", {
        method: "POST",
        headers: { "content-type": "application/json", [IDEMPOTENCY_HEADER]: draft.idemKeys.keyFor(body) },
        body,
      });
      if (!res.ok) {
        setSubmitting(false);
        // Friendly copy by code; a short specific validation reason is allowed
        // through (see friendlyErrorMessage).
        const reason = friendlyErrorMessage(res.code, res.message);
        toast.error(
          created > 0
            ? `Saved ${created} of ${filled.length}. "${field.label}" was not saved: ${reason}`
            : reason,
        );
        return;
      }
      created += 1;
      kept ||= isQueuedReply(res.data);
    }
    setSubmitting(false);
    draft.clear();
    void refreshHome();
    if (kept) {
      onKept();
      return;
    }
    toast.success(`${categoryName} entry saved`);
    router.replace(siteId ? `/app/sites/${siteId}` : "/app/dashboard");
  }

  if (fields === null) return <Skeleton className="mx-auto h-64 w-full max-w-2xl" />;
  if (treeResult && !treeResult.ok) return <ErrorNotice message="This form didn't load." onRetry={() => void mutate()} />;
  if (fields.length === 0) {
    return <EmptyState title="Nothing to fill in yet" hint="An admin adds the fields for this type under Admin, then Catalog" />;
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full max-w-2xl">
      <PageStack>
        <Card className="grid gap-card">
          <Field id="dyn-date" label="Date">
            <DatePicker id="dyn-date" value={date} onChange={setDate} clearable={false} />
          </Field>
          {fields.map((field) => {
            const id = `dyn-${field.fieldDefinitionId}`;
            const value = values[field.fieldDefinitionId] ?? "";
            const options = Array.isArray(field.options) ? (field.options as unknown[]) : [];
            const number = field.fieldType === "Number";
            return (
              <Field key={field.fieldDefinitionId} id={id} label={`${field.label}${field.unit ? ` (${field.unit})` : ""}`}>
                {field.fieldType === "Dropdown" ? (
                  <Select
                    id={id}
                    value={value}
                    onChange={(next) => setValue(field.fieldDefinitionId, next)}
                    options={[{ value: "", label: "Choose one" }, ...options.map((o) => ({ value: String(o), label: String(o) }))]}
                  />
                ) : (
                  <TextInput
                    id={id}
                    type={number ? "number" : "text"}
                    inputMode={number ? "decimal" : undefined}
                    step={number ? "any" : undefined}
                    enterKeyHint="next"
                    value={value}
                    onChange={(e) => setValue(field.fieldDefinitionId, e.target.value)}
                  />
                )}
              </Field>
            );
          })}
        </Card>
        <Button type="submit" icon={Check} loading={submitting} className="min-h-14">
          Save entry
        </Button>
      </PageStack>
    </form>
  );
}
