"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";

type Props = {
  open: boolean;
  /** Noun for copy, e.g. "Work Type" / "Unit" / "Tool". */
  noun: string;
  currentName: string;
  onClose: () => void;
  /** Return true on success (modal closes), false to keep it open. */
  onSubmit: (nextName: string) => Promise<boolean>;
};

// Dedicated rename dialog — replaces window.prompt so renaming is on-brand,
// validated, and keyboard-friendly (Enter submits, Escape/ backdrop closes).
export function RenameModal({ open, noun, currentName, onClose, onSubmit }: Props) {
  const [value, setValue] = useState(currentName);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reseed the field whenever a new target opens.
  useEffect(() => {
    if (open) {
      setValue(currentName);
      setSaving(false);
      // Focus + select after the modal mounts.
      const id = window.setTimeout(() => inputRef.current?.select(), 50);
      return () => window.clearTimeout(id);
    }
  }, [open, currentName]);

  const trimmed = value.trim();
  const canSave = trimmed.length > 0 && trimmed !== currentName && !saving;

  async function handleSubmit() {
    if (!canSave) return;
    setSaving(true);
    const ok = await onSubmit(trimmed);
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Rename ${noun.toLowerCase()}`}
      description={`Now called "${currentName}"`}
      footer={
        <>
          <Button variant="raised" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="rename-form" loading={saving} disabled={!canSave}>
            Save name
          </Button>
        </>
      }
    >
      <form
        id="rename-form"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void handleSubmit();
        }}
      >
        <Field id="rename-input" label="New name">
          <TextInput id="rename-input" ref={inputRef} value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
      </form>
    </Sheet>
  );
}
