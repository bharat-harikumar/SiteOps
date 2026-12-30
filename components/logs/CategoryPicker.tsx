"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/ui/confirm";
import { notifyError } from "@/lib/ui/toast";
import { AlertCircle, AlertTriangle, Loader2, Trash2 } from "lucide-react";

import { Button, IconButton } from "@/components/ui/Button";
import { Field, TextArea, TextInput } from "@/components/ui/Field";
import { ListRow } from "@/components/ui/ListRow";
import { Sheet } from "@/components/ui/Sheet";
import { TypeIcon } from "@/components/ui/TypeIcon";
import { entryTypeFromName } from "./entryTypes";
import { requestJson } from "@/lib/http/client";
import { useApiResult } from "@/lib/http/useApiQuery";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { Select } from "@/components/ui/Select";

export type CategoryOption = {
  categoryId: string;
  name: string;
  icon?: string | null;
};

type SimilarityCandidate = {
  id: string;
  name: string;
  score: number;
  band: "high" | "medium";
};

type SimilarityResponse = {
  candidates: SimilarityCandidate[];
  topScore: number;
  recommendedAction: "use_existing" | "create_new";
  requiresReview: boolean;
};

type CategoryCreateResponse = CategoryOption & {
  flaggedForReview?: boolean;
};

type CustomFieldDraft = {
  label: string;
  fieldType: "Text" | "Number";
  unit: string;
};

type Props = {
  initialCategories?: CategoryOption[];
  /** The page a type opens. Links, so it loads ahead of the tap. */
  hrefFor: (category: CategoryOption) => string;
  role: "Admin" | "Supervisor";
  siteId?: string;
};

const HINTS: Record<string, string> = {
  labour: "Who worked, and pay",
  material: "Quantity, unit, cost",
  machinery: "Count, hours, cost",
  expense: "Any other spend",
  incident: "Delay or accident",
};
const ORDER = Object.keys(HINTS);

export function CategoryPicker({ initialCategories = [], hrefFor, role, siteId }: Props) {
  const [catalog, setCatalog] = useState<CategoryOption[]>(initialCategories);
  // The page may be a copy from the last visit; this brings its types up to date.
  const { data: latest, mutate } = useApiResult<(CategoryOption & { purpose: string })[]>("/api/forms/categories");
  useEffect(() => {
    if (latest?.ok) setCatalog(latest.data.filter(({ purpose }) => purpose === "operation"));
  }, [latest]);
  const router = useRouter();
  const [openModal, setOpenModal] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [name, setName] = useState("");
  const [remarks, setRemarks] = useState("");
  const [fields, setFields] = useState<CustomFieldDraft[]>([]);
  const [creating, setCreating] = useState(false);
  const [confirmOverride, setConfirmOverride] = useState<SimilarityCandidate[] | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [similarity, setSimilarity] = useState<SimilarityResponse | null>(null);

  // The five everyday types first, in the order people think of them; then the team's own.
  const sorted = useMemo(() => {
    const rank = (c: CategoryOption) => (ORDER.indexOf(entryTypeFromName(c.name) ?? "") + ORDER.length + 1) % (ORDER.length + 1);
    return [...catalog].sort((a, b) => rank(a) - rank(b));
  }, [catalog]);

  const canCreate = useMemo(() => name.trim().length > 0, [name]);

  // Similarity is advisory — it shows a hint and never blocks submit — so the
  // settled name is what matters. Checking every keystroke sent one POST per
  // character through withApi and the rate limiter. 180 ms matches the global
  // search debounce.
  const debouncedName = useDebouncedValue(name, 180);
  useEffect(() => {
    // Empty is handled inside checkSimilarity, which clears the hint — an early
    // return here would strand the previous name's hint on screen.
    void checkSimilarity(debouncedName);
    // checkSimilarity only reads the argument; re-running on identity changes
    // would defeat the debounce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedName]);

  async function checkSimilarity(next: string) {
    const trimmed = next.trim();
    if (!trimmed) {
      setSimilarity(null);
      return;
    }
    const res = await requestJson<SimilarityResponse>("/api/forms/categories/similar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    if (!res.ok) return;
    setSimilarity(res.data);
  }

  function resetModal() {
    setName("");
    setRemarks("");
    setFields([]);
    setSimilarity(null);
    setConfirmOverride(null);
  }

  async function createCategory(overrideDuplicateWarning: boolean) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCreating(true);
    const res = await requestJson<CategoryCreateResponse>("/api/forms/categories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: trimmed,
        overrideDuplicateWarning,
        siteId,
        customFields: fields.filter((f) => f.label.trim()),
        remarks,
      }),
    });

    if (!res.ok) {
      setCreating(false);
      if (res.status === 409) {
        const details = res.details as
          | { candidates?: SimilarityCandidate[]; requiresReview?: boolean }
          | undefined;
        if (details?.requiresReview && details.candidates?.length) {
          setConfirmOverride(details.candidates);
          return;
        }
      }
      notifyError(res);
      return;
    }

    const created = {
      categoryId: res.data.categoryId,
      name: res.data.name,
      icon: res.data.icon ?? null,
    };

    setCreating(false);
    setCatalog((prev) => (prev.find((item) => item.categoryId === created.categoryId) ? prev : [created, ...prev]));
    if (res.data.flaggedForReview) {
      toast.success(`Created "${created.name}" and flagged for admin review`);
    } else {
      toast.success(`Created "${created.name}"`);
    }

    resetModal();
    setOpenModal(false);
    void mutate();
    router.push(hrefFor(created));
  }

  async function handleDelete(category: CategoryOption) {
    if (role !== "Admin") return;
    const confirmed = await confirmDialog({
      title: "Delete Category",
      message: `Are you sure you want to delete category "${category.name}"?`,
      confirmLabel: "Delete Category",
      tone: "danger",
    });
    if (!confirmed) return;

    const prevCatalog = catalog;
    setCatalog((prev) => prev.filter((item) => item.categoryId !== category.categoryId));
    setDeletingId(category.categoryId);

    const res = await requestJson<null>(`/api/forms/categories/${category.categoryId}`, {
      method: "DELETE",
    });
    setDeletingId(null);

    if (!res.ok) {
      setCatalog(prevCatalog);
      notifyError(res);
      return;
    }
    toast.success(`Deleted "${category.name}"`);
    void mutate();
  }

  const closeModal = () => {
    setOpenModal(false);
    resetModal();
  };
  const setField = (index: number, patch: Partial<CustomFieldDraft>) =>
    setFields((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <div className="grid gap-card">
      <ul className="grid gap-row">
        {sorted.map((c) => {
          // Lets "Machinery/Equipment" break at the slash on a narrow phone.
          const title = c.name.split("/").flatMap((part, i) => (i ? ["/", <wbr key={i} />, part] : [part]));
          const type = entryTypeFromName(c.name);
          return (
            <li key={c.categoryId}>
              {removing ? (
                <ListRow
                  leading={<TypeIcon type={type} />}
                  title={title}
                  actions={
                    <IconButton
                      bare
                      label={`Delete category ${c.name}`}
                      tone="danger"
                      icon={deletingId === c.categoryId ? Loader2 : Trash2}
                      className={deletingId === c.categoryId ? "[&_svg]:animate-spin" : ""}
                      disabled={deletingId === c.categoryId}
                      onClick={() => void handleDelete(c)}
                    />
                  }
                />
              ) : (
                <ListRow
                  href={hrefFor(c)}
                  leading={<TypeIcon type={type} />}
                  title={title}
                  subtitle={type ? HINTS[type] : "Added by your team"}
                />
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex justify-center gap-7">
        <Button variant="link" onClick={() => setOpenModal(true)}>
          Add a type
        </Button>
        {role === "Admin" && (
          <Button variant="link" aria-pressed={removing} onClick={() => setRemoving(!removing)}>
            {removing ? "Done" : "Remove a type"}
          </Button>
        )}
      </div>

      <Sheet
        open={openModal}
        onClose={closeModal}
        title="Add Category"
        footer={
          <>
            <Button variant="raised" onClick={closeModal}>
              Cancel
            </Button>
            <Button
              disabled={!canCreate}
              loading={creating}
              onClick={() => void createCategory(Boolean(confirmOverride?.length))}
            >
              {confirmOverride?.length ? "Create & Flag Review" : "Create Category"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <Field id="category-name" label="Name">
            <TextInput
              id="category-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Concrete Pouring"
            />
          </Field>

          <div className="grid gap-2.5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-ink-muted">Input Fields</p>
              <Button
                variant="raised"
                size="sm"
                onClick={() => setFields((prev) => [...prev, { label: "", fieldType: "Text", unit: "" }])}
              >
                Add Field
              </Button>
            </div>
            {fields.map((field, idx) => (
              <div key={idx} className="grid grid-cols-2 gap-2 rounded-card border border-line p-3">
                <div className="col-span-2">
                  <Field id={`category-field-${idx}-label`} label="Label">
                    <TextInput
                      id={`category-field-${idx}-label`}
                      type="text"
                      aria-label={`Custom field ${idx + 1} label`}
                      value={field.label}
                      onChange={(e) => setField(idx, { label: e.target.value })}
                    />
                  </Field>
                </div>
                <Field id={`category-field-${idx}-type`} label="Type">
                  <Select
                    id={`category-field-${idx}-type`}
                    aria-label={`Custom field ${idx + 1} type`}
                    value={field.fieldType}
                    onChange={(value) => setField(idx, { fieldType: value as "Text" | "Number" })}
                    options={[
                      { value: "Text", label: "Text" },
                      { value: "Number", label: "Number" },
                    ]}
                  />
                </Field>
                <Field id={`category-field-${idx}-unit`} label="Unit">
                  <TextInput
                    id={`category-field-${idx}-unit`}
                    type="text"
                    aria-label={`Custom field ${idx + 1} unit`}
                    value={field.unit}
                    onChange={(e) => setField(idx, { unit: e.target.value })}
                  />
                </Field>
              </div>
            ))}
          </div>

          <Field id="category-remarks" label="Remarks">
            <TextArea
              id="category-remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={2}
              placeholder="Optional note field"
            />
          </Field>

          {confirmOverride?.length ? (
            <div role="alert" className="flex items-start gap-3 rounded-card bg-warning-soft p-3 text-warning">
              <AlertCircle className="mt-0.5 size-5 shrink-0" strokeWidth={1.7} aria-hidden />
              <div className="min-w-0">
                <p className="text-sm font-semibold">Similar Categories Found</p>
                <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {confirmOverride.slice(0, 4).map((item) => (
                    <li key={item.id} className="[overflow-wrap:anywhere]">
                      {item.name} ({Math.round(item.score * 100)}%)
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          {similarity?.requiresReview && !confirmOverride?.length ? (
            <p className="flex items-center gap-1.5 text-sm font-medium text-warning">
              <AlertTriangle className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />
              Similar category detected — will require admin review
            </p>
          ) : null}
        </div>
      </Sheet>
    </div>
  );
}
