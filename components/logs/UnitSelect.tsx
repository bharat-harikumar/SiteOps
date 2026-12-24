"use client";

import { useEffect, useId } from "react";

import { dedupeUnitOptionsByName, displayUnitName } from "@/lib/catalog/units";
import { useApiResult } from "@/lib/http/useApiQuery";
import { notifyError } from "@/lib/ui/toast";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";

export type UnitOption = {
  unitId: string;
  label: string;
  mode: "master" | "custom";
  name: string;
};

type MasterUnit = {
  unitId: string;
  code: string;
  label: string;
  isActive: boolean;
};

type CustomUnit = {
  unitId: string;
  name: string;
  symbol: string | null;
  isActive: boolean;
};

type Props = {
  label: string;
  value: UnitOption | null;
  onChange: (value: UnitOption | null) => void;
  required?: boolean;
  allowedNames?: string[];
  id?: string;
  error?: string | null;
};

export function UnitSelect({ label, value, onChange, required, allowedNames, id: ownId, error }: Props) {
  const generatedId = useId();
  const id = ownId ?? generatedId;
  // Unit catalogs change rarely — cache + dedupe so reopening the form is instant.
  const { data: masterRes } = useApiResult<MasterUnit[]>("/api/catalog/units/master");
  const { data: customRes } = useApiResult<CustomUnit[]>("/api/catalog/units/custom");
  const loading = !masterRes || !customRes;
  const masterUnits = masterRes?.ok ? masterRes.data.filter((unit) => unit.isActive) : [];
  const customUnits = customRes?.ok ? customRes.data.filter((unit) => unit.isActive) : [];

  useEffect(() => {
    if (masterRes && !masterRes.ok) notifyError(masterRes);
  }, [masterRes]);
  useEffect(() => {
    if (customRes && !customRes.ok) notifyError(customRes);
  }, [customRes]);

  const options: UnitOption[] = dedupeUnitOptionsByName([
    ...masterUnits.map((unit) => ({
      unitId: unit.unitId,
      label: displayUnitName(unit.label),
      mode: "master" as const,
      name: displayUnitName(unit.label),
    })),
    ...(allowedNames?.length ? [] : customUnits.map((unit) => ({
      unitId: unit.unitId,
      label: displayUnitName(unit.symbol ? `${unit.name} (${unit.symbol})` : unit.name),
      mode: "custom" as const,
      name: displayUnitName(unit.name),
    }))),
  ].filter((unit) => !allowedNames?.length || allowedNames.includes(unit.name)));

  useEffect(() => {
    if (!value || !allowedNames?.length) return;
    if (!allowedNames.includes(value.name)) onChange(null);
  }, [allowedNames, onChange, value]);

  return (
    <Field id={id} label={label} required={required} error={error}>
      <Select
        id={id}
        value={value ? `${value.mode}:${value.unitId}` : ""}
        onChange={(next) => {
          const nextValue = options.find(
            (option) => `${option.mode}:${option.unitId}` === next,
          ) ?? null;
          onChange(nextValue);
        }}
        required={required}
        disabled={loading}
        label={label}
        aria-label={label}
        options={[
          { value: "", label: loading ? "Loading…" : "Choose one" },
          ...options.map((option) => ({
            value: `${option.mode}:${option.unitId}`,
            label: option.label,
          })),
        ]}
      />
    </Field>
  );
}
