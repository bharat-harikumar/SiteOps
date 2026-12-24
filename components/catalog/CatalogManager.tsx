"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Combine,
  HardHat,
  Layers,
  Package,
  Pause,
  Pencil,
  Play,
  ReceiptIndianRupee,
  Ruler,
  Shapes,
  TriangleAlert,
  Truck,
  type LucideIcon,
} from "lucide-react";

import { AllowedUnitsEditor } from "@/components/catalog/AllowedUnitsEditor";
import { CatalogAddModal } from "@/components/catalog/CatalogAddModal";
import { CatalogPending, CatalogSection, InactiveCard } from "@/components/catalog/CatalogParts";
import { MergeModal, type MergeCandidate } from "@/components/catalog/MergeModal";
import { RenameModal } from "@/components/catalog/RenameModal";
import type { RowAction } from "@/components/catalog/RowActionsMenu";
import { useCatalogOverview, type CatalogItem } from "@/components/catalog/useCatalogOverview";
import { ErrorNotice } from "@/components/ui/page-primitives";
import type { CatalogOverviewList } from "@/lib/catalog/overview";

const LIST_ICONS: Record<string, LucideIcon> = {
  work_type: HardHat,
  material_type: Package,
  work_stage: Layers,
  equipment_type: Truck,
  expense_category: ReceiptIndianRupee,
  incident_type: TriangleAlert,
  severity: TriangleAlert,
};

export function CatalogManager({ tabs }: { tabs?: ReactNode }) {
  const catalog = useCatalogOverview();
  const [activeOperation, setActiveOperation] = useState(0);
  const [showInactive, setShowInactive] = useState(false);
  const [unitsFor, setUnitsFor] = useState<{ id: string; name: string } | null>(null);
  const { operations, busyId, renameTarget, setRenameTarget, mergeState, setMergeState } = catalog;

  if (!operations) {
    return (
      <div className="cols">
        <div>
          {tabs}
          <CatalogPending failed={Boolean(catalog.failed)} what="the catalog" onRetry={catalog.retry} />
        </div>
      </div>
    );
  }

  const current = operations[activeOperation];

  function rowActions(list: CatalogOverviewList, items: CatalogItem[], index: number): RowAction[] {
    const item = items[index];
    const busy = busyId === item.subcategoryId;
    const actions: RowAction[] = [
      { label: "Move up", icon: ArrowUp, onSelect: () => void catalog.reorder(list, items, index, -1), disabled: index === 0 || busy },
      { label: "Move down", icon: ArrowDown, onSelect: () => void catalog.reorder(list, items, index, 1), disabled: index === items.length - 1 || busy },
      { label: "Rename", icon: Pencil, onSelect: () => setRenameTarget({ id: item.subcategoryId, name: item.name, noun: list.noun }), disabled: busy },
      { label: item.isActive ? "Deactivate" : "Activate", icon: item.isActive ? Pause : Play, onSelect: () => void catalog.toggleActive(item), disabled: busy },
    ];
    if (list.key === "material_type") {
      actions.push({ label: "Units", icon: Ruler, onSelect: () => setUnitsFor({ id: item.subcategoryId, name: item.name }) });
    }
    actions.push({ label: "Merge", icon: Combine, onSelect: () => setMergeState({ source: item, list }), disabled: busy });
    return actions;
  }

  const mergeCandidates: MergeCandidate[] = mergeState
    ? mergeState.list.items
        .filter((i) => i.subcategoryId !== mergeState.source.subcategoryId && i.isActive)
        .map((i) => ({ id: i.subcategoryId, name: i.name, usageCount: i.usageCount }))
    : [];

  return (
    <div className="cols">
      <div>
        {tabs}
        {catalog.failed && <ErrorNotice message="Could not refresh the catalog." onRetry={catalog.retry} />}

        {/* The chips scroll inside their own box; the padding keeps their shadows whole. */}
        <div role="group" aria-label="Operation" className="scrollbar-none -mx-[20px] -my-2 flex gap-2.25 overflow-x-auto px-[20px] py-2 lg:-mx-2 lg:px-2">
          {operations.map((op, i) => {
            const chosen = i === activeOperation;
            return (
              <button
                key={op.operation}
                type="button"
                aria-pressed={chosen}
                onClick={() => setActiveOperation(i)}
                className={`pressable min-h-11 shrink-0 rounded-field px-3.5 text-sm font-semibold ${chosen ? "solid" : "raised-sm text-ink"}`}
              >
                {op.operation}
              </button>
            );
          })}
        </div>

        {current?.lists.map((list) => {
          const items = showInactive ? list.items : list.items.filter((i) => i.isActive);
          return (
            <CatalogSection
              key={list.key}
              title={list.noun[0] + list.noun.slice(1).toLowerCase()}
              icon={LIST_ICONS[list.key] ?? Shapes}
              add={
                <CatalogAddModal
                  noun={list.noun}
                  solid
                  disabled={!list.categoryId}
                  withRemark
                  onCheckSimilarity={catalog.makeCheckSimilarity(list.categoryId)}
                  onCreate={catalog.makeCreate(list.categoryId, list.noun)}
                />
              }
              rows={items.map((item, index) => ({
                id: item.subcategoryId,
                name: item.name,
                isActive: item.isActive,
                usageCount: item.usageCount,
                actions: rowActions(list, items, index),
              }))}
            />
          );
        })}
      </div>
      <div>
        <InactiveCard checked={showInactive} onChange={setShowInactive} />
      </div>

      <RenameModal
        open={Boolean(renameTarget)}
        noun={renameTarget?.noun ?? "Item"}
        currentName={renameTarget?.name ?? ""}
        onClose={() => setRenameTarget(null)}
        onSubmit={catalog.submitRename}
      />

      <MergeModal
        open={Boolean(mergeState)}
        sourceName={mergeState?.source.name ?? ""}
        candidates={mergeCandidates}
        onClose={() => setMergeState(null)}
        onMerge={catalog.submitMerge}
      />

      {unitsFor ? (
        <AllowedUnitsEditor subcategoryId={unitsFor.id} name={unitsFor.name} onClose={() => setUnitsFor(null)} />
      ) : null}
    </div>
  );
}
