import { formatCurrency } from "@/components/operations/entryFormat";
import { ENTRY_FIELD_CONSTRAINTS } from "@/lib/entryTypes/constraints";
import { labourSpend } from "@/lib/services/labourSpend";

import type { ValidationFailure } from "./EntryForm.validate";

type Props = {
  splitLabour: boolean;
  values: Record<string, unknown>;
  update: (name: string, value: string) => void;
  fieldError: ValidationFailure | null;
};

type InputRules = { min: number; max?: number; step: number; required?: boolean };
type Role = {
  label: string;
  countName: string;
  wageName: string;
  idPrefix: string;
  countRules: InputRules;
  wageRules: InputRules;
};

const SPLIT_RULES = { idPrefix: "split-", countRules: { min: 0, step: 1 }, wageRules: { min: 0, step: 0.01 } };
const SPLIT_ROLES: Role[] = [
  { label: "Mason", countName: "masonCount", wageName: "masonSalaryAmount", ...SPLIT_RULES },
  { label: "Helper", countName: "helperCount", wageName: "helperSalaryAmount", ...SPLIT_RULES },
];
// Ordinary labour saves to peopleCount / wagePerHead. The `field-` ids are what
// EntryForm scrolls to and focuses when one of them fails validation.
const LABOUR_ROLES: Role[] = [
  {
    label: "Labour",
    countName: "peopleCount",
    wageName: "wagePerHead",
    idPrefix: "field-",
    countRules: { ...ENTRY_FIELD_CONSTRAINTS.peopleCount, required: true },
    wageRules: { ...ENTRY_FIELD_CONSTRAINTS.wagePerHead, required: true },
  },
];

const labelClass = "text-xs font-semibold text-slate-400";
const errorClass = "text-xs font-semibold text-rose-400";

// Who worked and what each person was paid: Mason + Helper boxes on split work
// types (Plastering / Brick work), one Labour box on every other type.
export function LabourCostFields({ splitLabour, values, update, fieldError }: Props) {
  const roles = splitLabour ? SPLIT_ROLES : LABOUR_ROLES;
  const num = (name: string) => Number(values[name] || 0);
  // The salary field is a PER-PERSON wage, so a role costs count × wage. The
  // total comes from labourSpend — the same function the saved entry is read
  // back through — so the form can never quote a figure the list disagrees
  // with. Only the visible roles are passed: values typed before switching work
  // type stay in the form state but are not saved.
  const entryTotal = labourSpend(
    Object.fromEntries(roles.flatMap((r) => [r.countName, r.wageName]).map((name) => [name, num(name)])),
  );

  const renderInput = (role: Role, name: string, label: string, rules: InputRules, inputMode: "numeric" | "decimal") => {
    const id = `${role.idPrefix}${name}`;
    // Split errors cover the whole grid and are shown above it instead.
    const error = !splitLabour && fieldError?.field === name ? fieldError.message : null;
    return (
      <div className="space-y-2">
        <label htmlFor={id} className={labelClass}>
          {label}
          {rules.required ? " *" : null}
        </label>
        <input
          id={id}
          type="number"
          inputMode={inputMode}
          {...rules}
          value={String(values[name] ?? "")}
          onChange={(event) => update(name, event.target.value)}
          className="input-standard"
        />
        {error ? (
          <p role="alert" className={errorClass}>
            {error}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <div className={splitLabour ? "grid gap-4 md:grid-cols-2" : "grid gap-4"}>
      {!splitLabour ? null : fieldError?.field === "masonCount" ? (
        <p id="field-masonCount" role="alert" className={`md:col-span-2 ${errorClass}`}>
          {fieldError.message}
        </p>
      ) : (
        // Keeps the scroll anchor resolvable on the very first submit, before
        // the error node has been rendered.
        <span id="field-masonCount" className="hidden" aria-hidden="true" />
      )}
      {roles.map((role) => (
        <section key={role.label} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs font-semibold text-blue-400">{role.label}</p>
          {renderInput(role, role.countName, "Count", role.countRules, "numeric")}
          {renderInput(role, role.wageName, "Salary Amount (per person)", role.wageRules, "decimal")}
          <p className="text-xs font-semibold text-slate-400">
            {num(role.countName)} x {formatCurrency(num(role.wageName))} ={" "}
            <span className="text-slate-200">{formatCurrency(num(role.countName) * num(role.wageName))}</span>
          </p>
        </section>
      ))}
      <p
        className={`${splitLabour ? "md:col-span-2 " : ""}flex items-center justify-between rounded-xl border border-blue-500/20 bg-blue-500/10 px-4 py-3 text-sm font-semibold text-slate-200`}
      >
        <span className="text-xs font-semibold text-blue-400">Entry total</span>
        <span className="text-blue-400">{formatCurrency(entryTotal)}</span>
      </p>
    </div>
  );
}
