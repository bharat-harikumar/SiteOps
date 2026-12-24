"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { ErrorNotice, Skeleton } from "@/components/ui/page-primitives";
import { requestJson } from "@/lib/http/client";
import { notifyError } from "@/lib/ui/toast";
import { Checkbox, Radio } from "@/components/ui/Checkbox";

type UnitOption = { unitId: string; label: string };
type Mapping = { unitId: string; label: string; isDefault: boolean };
type EditorData = { mappings: Mapping[]; activeUnits: UnitOption[] };

type Props = {
  subcategoryId: string;
  name: string;
  onClose: () => void;
};

// Materials → Material Type: pick which units this material may use and the
// default. Empty selection falls back to all active units (design §3.3).
export function AllowedUnitsEditor({ subcategoryId, name, onClose }: Props) {
  const [data, setData] = useState<EditorData | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [defaultUnitId, setDefaultUnitId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await requestJson<EditorData>(`/api/catalog/material-units/${subcategoryId}`);
      if (!active) return;
      if (!res.ok) {
        setLoadFailed(true);
        return;
      }
      setData(res.data);
      setSelected(new Set(res.data.mappings.map((m) => m.unitId)));
      setDefaultUnitId(res.data.mappings.find((m) => m.isDefault)?.unitId ?? null);
    })();
    return () => {
      active = false;
    };
  }, [subcategoryId, attempt]);

  function toggle(unitId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(unitId)) {
        next.delete(unitId);
        if (defaultUnitId === unitId) setDefaultUnitId(null);
      } else {
        next.add(unitId);
      }
      return next;
    });
  }

  async function save() {
    setSaving(true);
    const unitIds = [...selected];
    const res = await requestJson(`/api/catalog/material-units/${subcategoryId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ unitIds, defaultUnitId: defaultUnitId ?? undefined }),
    });
    setSaving(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success(unitIds.length ? `Saved allowed units for "${name}"` : `Cleared allowed units for "${name}" (all units allowed)`);
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Units for ${name}`}
      description="Tick the units this material can use. Tick none to allow every unit."
      footer={
        data ? (
          <>
            <Button variant="raised" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={saving} onClick={() => void save()}>
              Save units
            </Button>
          </>
        ) : undefined
      }
    >
      {loadFailed ? (
        <ErrorNotice
          message="Could not load the units."
          onRetry={() => {
            setLoadFailed(false);
            setAttempt((n) => n + 1);
          }}
        />
      ) : !data ? (
        <div role="status" aria-busy="true" aria-label="Loading units" className="grid gap-row">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-11" />
          ))}
        </div>
      ) : (
        <ul>
          {data.activeUnits.map((unit) => {
            const checked = selected.has(unit.unitId);
            return (
              <li key={unit.unitId} className="flex items-center justify-between gap-3 border-b border-line last:border-0">
                <label className="flex min-h-12.5 min-w-0 flex-1 items-center gap-3 [overflow-wrap:anywhere]">
                  <Checkbox checked={checked} onChange={() => toggle(unit.unitId)} />
                  {unit.label}
                </label>
                <label className={`flex min-h-11 shrink-0 items-center gap-2 text-sm text-ink-muted ${checked ? "" : "opacity-40"}`}>
                  <Radio
                    name="default-unit"
                    disabled={!checked}
                    checked={defaultUnitId === unit.unitId}
                    onChange={() => setDefaultUnitId(unit.unitId)}
                  />
                  Default
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
