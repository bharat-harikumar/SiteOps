"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Pause, Pencil, Play, Ruler } from "lucide-react";
import { toast } from "sonner";

import { CatalogAddModal, type CatalogCreateResult } from "@/components/catalog/CatalogAddModal";
import { CatalogPending, CatalogSection, InactiveCard } from "@/components/catalog/CatalogParts";
import { RenameModal } from "@/components/catalog/RenameModal";
import type { RowAction } from "@/components/catalog/RowActionsMenu";
import { Field, TextInput } from "@/components/ui/Field";
import { Card } from "@/components/ui/Surface";
import { EmptyState, ErrorNotice } from "@/components/ui/page-primitives";
import type { UnitGroup, UnitRow } from "@/lib/catalog/units";
import { requestJson } from "@/lib/http/client";
import { useApiResult } from "@/lib/http/useApiQuery";
import { notifyError } from "@/lib/ui/toast";

import { useLastData } from "./useLastData";

type UnitsResponse = { groups: UnitGroup[] };

export function UnitsManager({ tabs }: { tabs?: ReactNode }) {
  const { data: result, mutate, isLoading } = useApiResult<UnitsResponse>("/api/catalog/units");
  const [showInactive, setShowInactive] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);

  const data = useLastData(result);

  async function patch(unitId: string, body: Record<string, unknown>) {
    setBusyId(unitId);
    const res = await requestJson(`/api/catalog/units/${unitId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusyId(null);
    if (!res.ok) {
      notifyError(res);
      return false;
    }
    await mutate();
    return true;
  }

  async function toggleActive(unit: UnitRow) {
    if (await patch(unit.unitId, { isActive: !unit.isActive })) {
      toast.success(`${unit.isActive ? "Deactivated" : "Activated"} "${unit.label}"`);
    }
  }

  async function submitRename(next: string) {
    if (!renameTarget) return false;
    const ok = await patch(renameTarget.id, { label: next });
    if (ok) toast.success(`Renamed to "${next}"`);
    return ok;
  }

  async function reorder(units: UnitRow[], index: number, direction: -1 | 1) {
    const a = units[index];
    const b = units[index + direction];
    if (!a || !b) return;
    const aOrder = a.sortOrder;
    const bOrder = b.sortOrder === aOrder ? aOrder + direction : b.sortOrder;
    setBusyId(a.unitId);
    const ok1 = await requestJson(`/api/catalog/units/${a.unitId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sortOrder: bOrder }),
    });
    const ok2 = await requestJson(`/api/catalog/units/${b.unitId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sortOrder: aOrder }),
    });
    setBusyId(null);
    // A partial failure changes one of the two rows, so reload either way.
    if (!ok1.ok || !ok2.ok) notifyError(ok1.ok ? ok2 : ok1);
    await mutate();
  }

  async function checkSimilarity(name: string) {
    const res = await requestJson<{ requiresReview: boolean }>("/api/catalog/units/similar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    return res.ok ? { requiresReview: res.data.requiresReview } : null;
  }

  function makeCreate(category: string) {
    return async ({ name }: { name: string; remark: string | null; override: boolean }): Promise<CatalogCreateResult> => {
      const trimmed = category.trim();
      if (!trimmed) return { status: "error" };
      const res = await requestJson<{ label: string }>("/api/catalog/units", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ label: name, category: trimmed }),
      });
      if (!res.ok) {
        notifyError(res);
        return { status: "error" };
      }
      toast.success(`Added unit "${res.data.label}"`);
      setNewCategory("");
      await mutate();
      return { status: "created" };
    };
  }

  function buildRowActions(units: UnitRow[], unit: UnitRow, index: number): RowAction[] {
    const busy = busyId === unit.unitId;
    return [
      { label: "Move up", icon: ArrowUp, onSelect: () => void reorder(units, index, -1), disabled: index === 0 || busy },
      { label: "Move down", icon: ArrowDown, onSelect: () => void reorder(units, index, 1), disabled: index === units.length - 1 || busy },
      { label: "Rename", icon: Pencil, onSelect: () => setRenameTarget({ id: unit.unitId, name: unit.label }), disabled: busy },
      {
        label: unit.isActive ? "Deactivate" : "Activate",
        icon: unit.isActive ? Pause : Play,
        onSelect: () => void toggleActive(unit),
        disabled: busy,
      },
    ];
  }

  const failed = Boolean(result && !result.ok);
  if (isLoading || !data) {
    return (
      <div className="cols">
        <div>
          {tabs}
          <CatalogPending failed={failed} what="the units" onRetry={() => void mutate()} />
        </div>
      </div>
    );
  }

  const groups = data.groups
    .map((group) => ({ ...group, units: showInactive ? group.units : group.units.filter((u) => u.isActive) }))
    .filter((group) => group.units.length > 0);

  return (
    <div className="cols">
      <div>
        {tabs}
        {failed && <ErrorNotice message="Could not refresh the units." onRetry={() => void mutate()} />}
        {groups.length === 0 ? (
          <EmptyState title="No units yet" hint="Name a quantity type to add the first one" />
        ) : (
          groups.map(({ category, units }) => (
            <CatalogSection
              key={category}
              title={category}
              icon={Ruler}
              add={<CatalogAddModal noun="Unit" solid onCheckSimilarity={checkSimilarity} onCreate={makeCreate(category)} />}
              rows={units.map((unit, index) => ({
                id: unit.unitId,
                name: unit.label,
                isActive: unit.isActive,
                usageCount: unit.usageCount,
                actions: buildRowActions(units, unit, index),
              }))}
            />
          ))
        )}
      </div>
      <div>
        <InactiveCard checked={showInactive} onChange={setShowInactive} />
        <Card className="grid gap-2">
          <Field id="quantity-type" label="New quantity type" hint="For example Weight. Then add its first unit.">
            <TextInput id="quantity-type" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
          </Field>
          <div>
            <CatalogAddModal
              noun="Unit"
              disabled={!newCategory.trim()}
              onCheckSimilarity={checkSimilarity}
              onCreate={makeCreate(newCategory)}
            />
          </div>
        </Card>
      </div>

      <RenameModal
        open={Boolean(renameTarget)}
        noun="Unit"
        currentName={renameTarget?.name ?? ""}
        onClose={() => setRenameTarget(null)}
        onSubmit={submitRename}
      />
    </div>
  );
}
