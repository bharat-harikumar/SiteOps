import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { Field, TextInput } from "@/components/ui/Field";

/** A labelled box with its icon at the end. */
export function IconField({
  id,
  label,
  icon: Icon,
  error,
  ...input
}: ComponentProps<typeof TextInput> & { id: string; label: string; icon: LucideIcon; error?: string | null }) {
  return (
    <Field id={id} label={label} error={error}>
      <InputWithIcon id={id} icon={Icon} {...input} />
    </Field>
  );
}

function InputWithIcon({ icon: Icon, ...input }: ComponentProps<typeof TextInput> & { icon: LucideIcon }) {
  return (
    <div className="relative">
      <TextInput {...input} className="pr-12" />
      <Icon className="pointer-events-none absolute right-4 top-3.75 size-5" strokeWidth={1.7} aria-hidden />
    </div>
  );
}
