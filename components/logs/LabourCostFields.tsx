import { CountInput } from "@/components/ui/CountInput";
import { Field, TextInput } from "@/components/ui/Field";
import { Card } from "@/components/ui/Surface";
import { ENTRY_FIELD_CONSTRAINTS } from "@/lib/entryTypes/constraints";
import { labourSpend } from "@/lib/services/labourSpend";

import type { ValidationFailure } from "./EntryForm.validate";

type InputRules = { min: number; max?: number; step: number; required?: boolean };
type Role = {
  label: string;
  one: string;
  many: string;
  countName: string;
  wageName: string;
  idPrefix: string;
  countRules: InputRules;
  wageRules: InputRules;
};

const SPLIT_RULES = { idPrefix: "split-", countRules: { min: 0, step: 1 }, wageRules: { min: 0, step: 0.01 } };
const SPLIT_ROLES: Role[] = [
  { label: "Masons", one: "mason", many: "masons", countName: "masonCount", wageName: "masonSalaryAmount", ...SPLIT_RULES },
  { label: "Helpers", one: "helper", many: "helpers", countName: "helperCount", wageName: "helperSalaryAmount", ...SPLIT_RULES },
];
// Ordinary labour saves to peopleCount / wagePerHead. The `field-` ids are what
// EntryForm scrolls to and focuses when one of them fails validation.
const LABOUR_ROLES: Role[] = [
  {
    label: "People",
    one: "person",
    many: "people",
    countName: "peopleCount",
    wageName: "wagePerHead",
    idPrefix: "field-",
    countRules: { ...ENTRY_FIELD_CONSTRAINTS.peopleCount, required: true },
    wageRules: { ...ENTRY_FIELD_CONSTRAINTS.wagePerHead, required: true },
  },
];
const rolesFor = (splitLabour: boolean) => (splitLabour ? SPLIT_ROLES : LABOUR_ROLES);

/**
 * What the crew costs, line by line and in all. The total comes from labourSpend,
 * the function the saved entry is read back through, so the form can never quote
 * a figure the list disagrees with. Only the roles on screen count: values typed
 * before switching work type stay in the form but are not saved.
 */
export function labourTotal(splitLabour: boolean, values: Record<string, unknown>) {
  const num = (name: string) => Number(values[name] || 0);
  const roles = rolesFor(splitLabour);
  return {
    total: labourSpend(Object.fromEntries(roles.flatMap((r) => [r.countName, r.wageName]).map((name) => [name, num(name)]))),
    lines: roles.map((role) => {
      const count = num(role.countName);
      return { label: `${count} ${count === 1 ? role.one : role.many}`, amount: count * num(role.wageName) };
    }),
  };
}

// Who worked and what each person was paid: masons and helpers on split work
// types (plastering, brick work), one card of people on every other type.
export function LabourCostFields({
  splitLabour,
  values,
  update,
  fieldError,
}: {
  splitLabour: boolean;
  values: Record<string, unknown>;
  update: (name: string, value: string) => void;
  fieldError: ValidationFailure | null;
}) {
  // On split types an error on masonCount is about the whole crew, so it leads.
  const crewError = splitLabour && fieldError?.field === "masonCount" ? fieldError.message : null;
  const errorFor = (name: string) => (fieldError?.field === name && !crewError ? fieldError.message : null);

  return (
    <>
      {crewError && (
        <p id="field-masonCount" role="alert" className="rounded-card bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          {crewError}
        </p>
      )}
      {rolesFor(splitLabour).map((role) => {
        const wageId = `${role.idPrefix}${role.wageName}`;
        return (
          <Card key={role.label} className="grid gap-card">
            <CountInput
              id={`${role.idPrefix}${role.countName}`}
              label={role.label}
              value={String(values[role.countName] ?? "")}
              onChange={(value) => update(role.countName, value)}
              rules={role.countRules}
              error={errorFor(role.countName)}
              slider
            />
            <Field id={wageId} label={`Pay per ${role.one} (₹)`} required={role.wageRules.required} error={errorFor(role.wageName)}>
              <TextInput
                id={wageId}
                type="number"
                inputMode="decimal"
                enterKeyHint="next"
                {...role.wageRules}
                value={String(values[role.wageName] ?? "")}
                onChange={(event) => update(role.wageName, event.target.value)}
              />
            </Field>
          </Card>
        );
      })}
    </>
  );
}
