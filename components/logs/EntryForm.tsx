"use client";

import { Check, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavRouter } from '@/lib/nav/useNavRouter';
import { toast } from "sonner";
import { confirmDialog } from "@/lib/ui/confirm";
import { notifyError, notifyGenericError } from "@/lib/ui/toast";

import { requestJson } from "@/lib/http/client";
import { IDEMPOTENCY_HEADER } from "@/lib/http/idempotencyKey";
import { useApiResult } from "@/lib/http/useApiQuery";
import type { MaterialUnitRule } from "@/lib/catalog/units";
import { pickCategoryIdByName, type CategoryRowLike } from "@/lib/catalog/selectors";
import { isSplitLabourWorkType } from "@/lib/validation/schemas";
import { entrySuccessDestination } from "@/components/operations/categoryView";
import { type Entry } from "@/components/operations/entryFormat";
import { Toggle } from "@/components/ui/Toggle";
import { OT_AMOUNT_FIELD, overtimeHint, overtimePayload } from "@/components/logs/labourOvertime";

import {
  applyWorkStageRequirement,
  resolveEntryFields,
  resolveEntryKind,
  entryEndpointFor,
  numericInputModeFor,
  type EntryField,
} from "./entryFieldRegistry";
import { clearsFieldError, validateEntryValues, type ValidationFailure } from "./EntryForm.validate";
import { EntryTotal } from "./EntryTotal";
import { FormSession } from "./FormSession";
import { LabourCostFields, labourTotal } from "./LabourCostFields";
import { SubcategoryCombobox, type SubcategoryOption } from "./SubcategoryCombobox";
import { UnitSelect, type UnitOption } from "./UnitSelect";
import { Button } from "@/components/ui/Button";
import { CountInput } from "@/components/ui/CountInput";
import { DatePicker } from "@/components/ui/DatePicker";
import { Field, TextArea, TextInput } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Card } from "@/components/ui/Surface";
import { isQueuedReply } from "@/lib/pwa/outbox";
import type { Draft } from "@/lib/ui/draft";
import { useLocalToday } from "@/lib/ui/useLocalToday";

type Props = {
  categoryId: string;
  categoryName: string;
  siteId?: string;
  entryId?: string;
  initialValues?: Record<string, unknown>;
  // Drives the legacy Work Stage exemption — entries predating the field
  // (2026-07-25) must stay editable without inventing a building phase.
  entryCreatedAt?: string | null;
};

type FieldValue = string | number | SubcategoryOption | UnitOption | null;
type Typed = { values: Record<string, FieldValue>; otEnabled: boolean };

// Which card a field sits in. Anything else is something to count or pay for.
const BASICS = new Set(["date", "workType", "materialType", "equipmentType", "category", "incidentType", "severity", "workStage", "name"]);
const NOTES = new Set(["description", "remarks"]);
const HINTS: Record<string, string> = {
  remarks: "Anything the office should know",
  description: "What happened, or what it was for",
};

function defaultValue(field: EntryField): FieldValue {
  switch (field.kind) {
    case "date": // Today, once the phone has said which day that is.
    case "number":
    case "text":
    case "textarea":
    case "select":
      return "";
    case "subcategory":
    case "unit":
      return null;
  }
}

function selectedSubcategoryName(value: FieldValue) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object" && "name" in value) return String(value.name);
  return "";
}

export function EntryForm(props: Props) {
  const { categoryId, siteId, entryId } = props;
  return (
    // A saved entry is not kept half-changed: someone else may change it meanwhile.
    <FormSession<Typed> draftKey={entryId ? null : `entry:${categoryId}:${siteId ?? ""}`}>
      {({ draft, onKept }) => <FilledForm {...props} draft={draft} onKept={() => onKept(siteId)} />}
    </FormSession>
  );
}

function FilledForm({
  categoryId,
  categoryName,
  siteId,
  entryId,
  initialValues,
  entryCreatedAt,
  draft,
  onKept,
}: Props & { draft: Draft<Typed>; onKept: () => void }) {
  const router = useNavRouter();
  const fields = applyWorkStageRequirement(resolveEntryFields(categoryName), {
    // `isEdit` is declared below; use entryId directly rather than reordering.
    isEdit: Boolean(entryId),
    existingWorkStage: initialValues?.workStage as string | null | undefined,
    entryCreatedAt,
  });
  const kind = resolveEntryKind(categoryName);
  const isEdit = Boolean(entryId);

  const [values, setValues] = useState<Record<string, FieldValue>>(() => {
    if (draft.value) return draft.value.values;
    const v: Record<string, FieldValue> = {};
    for (const f of fields) {
      const raw = initialValues?.[f.name] as FieldValue | string | undefined;
      if (f.kind === "subcategory" && typeof raw === "string" && raw.trim()) {
        v[f.name] = {
          subcategoryId: `existing-${f.name}`,
          name: raw.trim(),
          categoryId,
        };
      } else if (f.kind === "unit" && raw && typeof raw === "object") {
        v[f.name] = raw as UnitOption;
      } else {
        v[f.name] = (raw as FieldValue | undefined) ?? defaultValue(f);
      }
    }
    for (const extra of [
      "salaryAmount",
      "masonCount",
      "masonSalaryAmount",
      "helperCount",
      "helperSalaryAmount",
      "otTotalAmount",
    ]) {
      if (initialValues?.[extra] !== undefined) {
        v[extra] = initialValues[extra] as FieldValue;
      }
    }
    return v;
  });
  const today = useLocalToday();
  const hasDate = fields.some((f) => f.name === "date");
  useEffect(() => {
    if (today && hasDate && !isEdit) setValues((v) => (v.date ? v : { ...v, date: today }));
  }, [today, hasDate, isEdit]);

  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fieldError, setFieldError] = useState<ValidationFailure | null>(null);

  const hadInitialOt = kind === "labour" && Boolean(initialValues?.otEnabled);
  const [otEnabled, setOtEnabled] = useState(draft.value?.otEnabled ?? hadInitialOt);
  const [touched, setTouched] = useState(draft.value !== null);
  useEffect(() => {
    if (touched) draft.save({ values, otEnabled });
  }, [draft, touched, values, otEnabled]);

  async function handleToggleOt(next: boolean) {
    // Switching OT off on a saved entry deletes its amount on save — confirm it.
    if (!next && isEdit && hadInitialOt) {
      const confirmed = await confirmDialog({
        title: "Remove overtime from this entry?",
        message: "The saved overtime amount is cleared when you save.",
        confirmLabel: "Remove overtime",
        tone: "danger",
      });
      if (!confirmed) return;
    }
    setTouched(true);
    setOtEnabled(next);
    if (!next) setFieldError((prev) => (prev?.field === "otTotalAmount" ? null : prev));
  }

  function update(name: string, val: FieldValue) {
    setFieldError((prev) => (prev && clearsFieldError(prev.field, name) ? null : prev));
    setTouched(true);
    setValues((s) => ({ ...s, [name]: val }));
  }

  const selectedWorkType = selectedSubcategoryName(values.workType);
  const selectedMaterialType = selectedSubcategoryName(values.materialType);
  const splitLabour = kind === "labour" && isSplitLabourWorkType(selectedWorkType);

  // Allowed units per material type come from the server (material_type_units
  // with an all-active-units fallback). Skip the fetch until a type is picked.
  const { data: ruleResult } = useApiResult<MaterialUnitRule>(
    kind === "material" && selectedMaterialType
      ? `/api/catalog/material-units/resolve?materialType=${encodeURIComponent(selectedMaterialType)}`
      : null,
  );
  const materialUnitRule = ruleResult?.ok ? ruleResult.data : null;

  // Former-enum fields (Work Stage, Expense Category, Incident Type, Severity)
  // source their options from a managed list in a *different* category, so we
  // resolve those category ids by name (design §3.3). Skip the fetch unless the
  // form actually has a catalog-backed field.
  const hasCatalogFields = fields.some((f) => f.catalogCategoryName);
  const { data: categoriesRes } = useApiResult<CategoryRowLike[]>(
    hasCatalogFields ? "/api/forms/categories" : null,
  );
  const categoryList = categoriesRes?.ok ? categoriesRes.data : [];
  function catalogParentIdFor(field: EntryField): string {
    if (!field.catalogCategoryName) return categoryId;
    return pickCategoryIdByName(categoryList, field.catalogCategoryName) ?? "";
  }

  function validate(): ValidationFailure | null {
    return validateEntryValues({
      fields,
      values,
      siteId: siteId ?? null,
      isEdit,
      splitLabour,
      otEnabled: kind === "labour" ? otEnabled : false,
    });
  }

  // After edit/delete, return to the operation's logs list (e.g. .../operations/material)
  // instead of the site detail page. New-log creation keeps landing on the site page.
  function successDestination(): string {
    if (!siteId) return "/app/dashboard";
    if (isEdit && kind !== "dynamic") {
      return `/app/sites/${siteId}/operations/${kind}`;
    }
    return `/app/sites/${siteId}`;
  }

  function buildPayload(): Record<string, unknown> {
    const payload: Record<string, unknown> = {};
    if (siteId) payload.siteId = siteId;

    for (const f of fields) {
      const v = values[f.name];
      if (f.kind === "unit") {
        const unit = v as UnitOption | null;
        if (unit) {
          payload.unit = unit.name;
          payload.unitMode = unit.mode;
          if (unit.mode === "master") {
            payload.unitMasterId = unit.unitId;
          } else {
            payload.unitCustomId = unit.unitId;
          }
        }
      } else if (f.kind === "subcategory") {
        const sub = v as SubcategoryOption | null;
        if (sub) payload[f.name] = sub.name;
        else if (isEdit && f.clearable) payload[f.name] = null; // send null → PATCH unsets it
      } else if (f.kind === "number") {
        if (v !== "" && v !== null && v !== undefined) payload[f.name] = Number(v);
      } else if (v !== "" && v !== null && v !== undefined) {
        payload[f.name] = v;
      }
    }
    if (kind === "labour" && splitLabour) {
      payload.masonCount = Number(values.masonCount || 0);
      payload.masonSalaryAmount = Number(values.masonSalaryAmount || 0);
      payload.helperCount = Number(values.helperCount || 0);
      payload.helperSalaryAmount = Number(values.helperSalaryAmount || 0);
      delete payload.peopleCount;
      delete payload.wagePerHead;
    }

    if (kind === "labour" && !splitLabour && payload.peopleCount && payload.wagePerHead) {
      payload.salaryAmount = Number(payload.peopleCount) * Number(payload.wagePerHead);
    }

    if (kind === "labour") {
      Object.assign(payload, overtimePayload({ otEnabled, isEdit, hadInitialOt, amount: values.otTotalAmount }));
    }

    // When the material type allows exactly one unit, auto-assign it; otherwise
    // keep whatever the user picked in the unit field.
    if (kind === "material" && materialUnitRule && materialUnitRule.allowedNames.length === 1) {
      payload.unit = materialUnitRule.preferredName;
    }
    return payload;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // Our own checks first, then the limits set on each input (lowest, highest, step).
    const outOfRange = (e.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>("input[id]:invalid");
    const err =
      validate() ??
      (outOfRange && { field: outOfRange.id.replace(/^(field|split)-/, ""), message: outOfRange.validationMessage });
    if (err) {
      setFieldError(err);
      // notifyGenericError is the string escape hatch (notifyError needs a
      // ClientResult). The message comes from our own validator, never a backend
      // string, so toast discipline is preserved.
      notifyGenericError(err.message);
      // Bring the field into view: on a long form its message is off-screen.
      const el = document.getElementById(`field-${err.field}`) ?? document.getElementById(`split-${err.field}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
      return;
    }
    setFieldError(null);
    setSubmitting(true);
    const payload = buildPayload();
    const url = isEdit ? `/api/entries/${entryId}?type=${kind}` : entryEndpointFor(kind);
    const method = isEdit ? "PATCH" : "POST";

    const body = JSON.stringify(payload);
    const res = await requestJson<unknown>(url, {
      method,
      headers: {
        "content-type": "application/json",
        // Creates only: PATCH already sets the same values on a retry.
        ...(isEdit ? {} : { [IDEMPOTENCY_HEADER]: draft.idemKeys.keyFor(body) }),
      },
      body,
    });
    setSubmitting(false);

    if (!res.ok) {
      notifyError(res);
      return;
    }
    draft.clear();
    if (isQueuedReply(res.data)) {
      onKept();
      return;
    }
    toast.success("Entry saved");
    const spend = kind === "material" || kind === "expense" || kind === "labour" || kind === "machinery";
    if (spend && res.data) {
      router.replace(entrySuccessDestination(res.data as Entry, kind, siteId ?? ""));
    } else {
      router.replace(successDestination());
    }
  }

  async function handleDelete() {
    if (!entryId || kind === "dynamic") return;
    const confirmed = await confirmDialog({
      title: "Delete this entry?",
      message: "It is removed from the site and its totals. This cannot be undone.",
      confirmLabel: "Delete entry",
      tone: "danger",
    });
    if (!confirmed) return;
    setDeleting(true);
    const res = await requestJson<null>(`/api/entries/${entryId}?type=${kind}`, {
      method: "DELETE",
    });
    setDeleting(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success("Entry deleted");
    router.replace(successDestination());
  }

  const errorFor = (name: string) => (fieldError?.field === name ? fieldError.message : null);
  const row = (f: EntryField, wide: boolean) => (
    <div key={f.name} className={wide ? "col-span-2" : "min-w-0"}>
      <FieldRow
        field={f}
        value={values[f.name]}
        onChange={(v) => update(f.name, v)}
        categoryId={catalogParentIdFor(f)}
        siteId={siteId}
        allowedUnitNames={kind === "material" ? (materialUnitRule?.allowedNames ?? undefined) : undefined}
        error={errorFor(f.name)}
      />
    </div>
  );
  /** Two to a line; a lone last one takes the whole line. */
  const paired = (list: EntryField[]) => (
    <Card className="grid grid-cols-2 gap-card">
      {list.map((f, index) => row(f, isCounted(f) || (index === list.length - 1 && index % 2 === 0)))}
    </Card>
  );

  const basics = fields.filter((f) => BASICS.has(f.name));
  const notes = fields.filter((f) => NOTES.has(f.name));
  // Counted ones lead, so the rest pair up under them.
  const amounts = fields
    .filter((f) => !BASICS.has(f.name) && !NOTES.has(f.name))
    .sort((a, b) => Number(isCounted(b)) - Number(isCounted(a)));

  return (
    <form onSubmit={handleSubmit} noValidate className="cols">
      <div>
        {paired(basics)}
        {kind === "labour" ? (
          <LabourCostFields splitLabour={splitLabour} values={values} update={update} fieldError={fieldError} />
        ) : (
          amounts.length > 0 && (
            <Card className="grid grid-cols-2 gap-card">
              {amounts.map((f) => {
                const pair = amounts.filter((other) => !isCounted(other));
                const at = pair.indexOf(f);
                return row(f, isCounted(f) || (at === pair.length - 1 && at % 2 === 0));
              })}
            </Card>
          )
        )}
      </div>

      <div>
        <Card className="grid gap-card">
          {kind === "labour" && (
            <>
              <Toggle checked={otEnabled} onChange={(next) => void handleToggleOt(next)} label="Overtime" />
              {otEnabled && (
                <FieldRow
                  field={OT_AMOUNT_FIELD}
                  value={values.otTotalAmount}
                  onChange={(v) => update(OT_AMOUNT_FIELD.name, v)}
                  hint={overtimeHint(splitLabour)}
                  error={errorFor(OT_AMOUNT_FIELD.name)}
                />
              )}
            </>
          )}
          {notes.map((f) => (
            <FieldRow key={f.name} field={f} value={values[f.name]} onChange={(v) => update(f.name, v)} error={errorFor(f.name)} />
          ))}
        </Card>
        <Total kind={kind} values={values} splitLabour={splitLabour} otEnabled={otEnabled} />
        <Button type="submit" icon={Check} loading={submitting} className="min-h-14">
          Save entry
        </Button>
        {isEdit && (
          <Button variant="link" icon={Trash2} loading={deleting} className="text-danger" onClick={() => void handleDelete()}>
            Delete entry
          </Button>
        )}
      </div>
    </form>
  );
}

const isCounted = (field: EntryField) => field.name === "count";

function Total({
  kind,
  values,
  splitLabour,
  otEnabled,
}: {
  kind: ReturnType<typeof resolveEntryKind>;
  values: Record<string, FieldValue>;
  splitLabour: boolean;
  otEnabled: boolean;
}) {
  const num = (name: string) => Number(values[name] || 0);
  switch (kind) {
    case "labour":
      return <EntryTotal {...labourTotal(splitLabour, values)} overtime={otEnabled ? num("otTotalAmount") : 0} />;
    case "material": {
      // The price of one shows a slipped digit at a glance.
      const unit = (values.unit as UnitOption | null)?.name;
      const each = num("quantity") > 0 && num("cost") > 0 ? [{ label: `For one ${unit ?? "unit"}`, amount: num("cost") / num("quantity") }] : [];
      return <EntryTotal total={num("cost")} lines={each} />;
    }
    case "machinery":
      return <EntryTotal total={num("totalCost")} lines={[]} />;
    case "expense":
      return <EntryTotal total={num("amount")} lines={[]} />;
    default:
      return null; // An incident costs nothing here.
  }
}

function FieldRow({
  field,
  value,
  onChange,
  categoryId = "",
  siteId,
  allowedUnitNames,
  hint,
  error,
}: {
  field: EntryField;
  value: FieldValue;
  onChange: (v: FieldValue) => void;
  categoryId?: string;
  siteId?: string;
  allowedUnitNames?: string[];
  hint?: string;
  error: string | null;
}) {
  const id = `field-${field.name}`;
  const text = String(value ?? "");

  if (field.kind === "unit") {
    return (
      <UnitSelect
        id={id}
        label={field.label}
        value={value as UnitOption | null}
        onChange={onChange}
        required={field.required}
        allowedNames={allowedUnitNames}
        error={error}
      />
    );
  }
  if (field.kind === "subcategory") {
    return (
      <SubcategoryCombobox
        id={id}
        label={field.label}
        noun={field.noun}
        parentCategoryId={categoryId}
        value={value as SubcategoryOption | null}
        onChange={onChange}
        required={field.required}
        siteId={siteId}
        error={error}
      />
    );
  }
  if (isCounted(field)) {
    const { min = 0, max, step = 1, required } = field;
    return (
      <CountInput id={id} label={field.label} value={text} onChange={onChange} rules={{ min, max, step, required }} error={error} slider />
    );
  }

  const money = field.kind === "number" && /cost|amount/i.test(field.name);
  return (
    <Field id={id} label={money ? `${field.label} (₹)` : field.label} hint={hint} error={error}>
      {field.kind === "select" ? (
        <Select
          id={id}
          value={text}
          onChange={onChange}
          required={field.required}
          options={[{ value: "", label: "Choose one" }, ...(field.options ?? [])]}
        />
      ) : field.kind === "textarea" ? (
        <TextArea
          id={id}
          rows={2}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          required={field.required}
          placeholder={HINTS[field.name]}
        />
      ) : field.kind === "date" ? (
        <DatePicker id={id} value={text} onChange={onChange} clearable={!field.required} />
      ) : (
        <TextInput
          id={id}
          type={field.kind === "number" ? "number" : "text"}
          inputMode={numericInputModeFor(field)}
          enterKeyHint="next"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          min={field.min}
          max={field.max}
          step={field.step}
          placeholder={field.placeholder}
          required={field.required}
        />
      )}
    </Field>
  );
}
