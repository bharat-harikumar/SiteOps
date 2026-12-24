"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Sheet } from "@/components/ui/Sheet";
import { useToolMutations, type ToolCategoryDTO } from "@/lib/client/tools";
import { notifyError } from "@/lib/ui/toast";

import { quantityError } from "./movementFormState";

type CategoryChoices = {
  categories: ToolCategoryDTO[];
  categoriesLoading?: boolean;
  categoriesError?: boolean;
  onRetryCategories?: () => void;
};

export function ToolAddModal({
  open,
  onClose,
  onCreated,
  ...choices
}: CategoryChoices & {
  open: boolean;
  onClose: () => void;
  onCreated: () => Promise<unknown> | void;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New tool type"
      footer={
        <>
          <Button variant="raised" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={id} loading={busy}>
            Create tool type
          </Button>
        </>
      }
    >
      <ToolAddForm
        {...choices}
        id={id}
        busy={busy}
        onBusy={setBusy}
        onSaved={async () => {
          await onCreated();
          onClose();
        }}
      />
    </Sheet>
  );
}

export function ToolAddForm({
  id,
  busy,
  onBusy,
  onSaved,
  categories,
  categoriesLoading = false,
  categoriesError = false,
  onRetryCategories,
}: CategoryChoices & {
  id: string;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const { createTool } = useToolMutations();
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [opening, setOpening] = useState("");
  const [tried, setTried] = useState(false);

  const active = categories.filter((category) => category.isActive);
  const errors = {
    name: name.trim() ? null : "Give it a name",
    category: categoryId ? null : "Choose a category",
    opening: opening === "" ? null : quantityError(opening, 1_000_000, true),
  };

  async function create(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    const first = Object.entries(errors).find(([, message]) => message)?.[0];
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }
    if (busy) return;
    onBusy(true);
    const res = await createTool({ name: name.trim(), categoryId, openingStock: Number(opening || 0) });
    onBusy(false);
    if (!res.ok) return notifyError(res);
    toast.success(`${res.data.name} added`);
    await onSaved();
  }

  return (
    <form id={id} onSubmit={(event) => void create(event)} noValidate className="grid gap-card">
      <Field id={`${id}-name`} label="Name" error={tried ? errors.name : null}>
        <TextInput
          id={`${id}-name`}
          autoFocus
          maxLength={120}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Manvatti, for example"
        />
      </Field>
      <Field id={`${id}-category`} label="Category" error={tried ? errors.category : null}>
        <Select
          id={`${id}-category`}
          value={categoryId}
          disabled={categoriesLoading || categoriesError}
          onChange={setCategoryId}
          options={[
            { value: "", label: categoriesLoading ? "Loading…" : "Choose one" },
            ...active.map((category) => ({ value: category.categoryId, label: category.name })),
          ]}
        />
      </Field>
      {categoriesError ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-control bg-danger-soft px-4 text-sm font-medium text-danger">
          Couldn&apos;t load tool categories
          <Button variant="link" className="shrink-0" onClick={onRetryCategories}>
            Retry categories
          </Button>
        </div>
      ) : (
        !categoriesLoading &&
        active.length === 0 && (
          <p className="text-sm text-ink-muted">
            Add a category in the{" "}
            <Link href="/app/admin/catalog?tab=tools" className="font-semibold text-accent-text underline">
              tool catalog
            </Link>{" "}
            first.
          </p>
        )
      )}
      <Field id={`${id}-opening`} label="How many are in the godown now" error={errors.opening}>
        <TextInput
          id={`${id}-opening`}
          inputMode="numeric"
          value={opening}
          onChange={(event) => setOpening(event.target.value)}
          placeholder="0"
        />
      </Field>
    </form>
  );
}
