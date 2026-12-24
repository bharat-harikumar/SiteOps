"use client";

import { useState, type ReactNode } from "react";
import { Pause, Pencil, Play, Plus, Wrench } from "lucide-react";
import { toast } from "sonner";

import { RenameModal } from "@/components/catalog/RenameModal";
import { RowActionsMenu, type RowAction } from "@/components/catalog/RowActionsMenu";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { ListRow } from "@/components/ui/ListRow";
import { Sheet } from "@/components/ui/Sheet";
import { StatusTag } from "@/components/ui/StatusTag";
import { Card, IconTile } from "@/components/ui/Surface";
import { Toggle } from "@/components/ui/Toggle";
import { EmptyState, ErrorNotice, SectionHeading, Skeleton } from "@/components/ui/page-primitives";
import { useToolCategories, useToolMutations, type ToolCategoryDTO } from "@/lib/client/tools";
import { notifyError } from "@/lib/ui/toast";

// Tool categories CRUD. Categories are deactivated (not deleted) when tools
// reference them — the FK restrict on tools.category_id backs this (case 9).
export function ToolCategoryManager({ kinds }: { kinds: ReactNode }) {
  const { data: result, mutate, isLoading } = useToolCategories();
  const { createCategory, updateCategory } = useToolMutations();
  const [showInactive, setShowInactive] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<ToolCategoryDTO | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [prefix, setPrefix] = useState("");

  const categories = result?.ok ? result.data.categories : [];
  const visible = showInactive ? categories : categories.filter((c) => c.isActive);

  async function create() {
    const n = name.trim();
    const p = prefix.trim();
    if (!n || !p) return;
    setBusyId("__new");
    const res = await createCategory({ name: n, codePrefix: p });
    setBusyId(null);
    if (!res.ok) return notifyError(res);
    toast.success(`Added category "${res.data.name}" (${res.data.codePrefix})`);
    setName("");
    setPrefix("");
    setAdding(false);
    await mutate();
  }

  async function patch(cat: ToolCategoryDTO, body: Parameters<typeof updateCategory>[1], msg: string) {
    setBusyId(cat.categoryId);
    const res = await updateCategory(cat.categoryId, body);
    setBusyId(null);
    if (!res.ok) return notifyError(res);
    toast.success(msg);
    await mutate();
  }

  // Returns true so RenameModal closes only on a successful PATCH; on failure
  // the modal stays open with the user's text intact. Deliberately not `patch()`
  // — that helper cannot report success/failure back to the modal.
  async function submitRename(nextName: string): Promise<boolean> {
    const cat = renaming;
    if (!cat) return true;
    setBusyId(cat.categoryId);
    const res = await updateCategory(cat.categoryId, { name: nextName });
    setBusyId(null);
    if (!res.ok) {
      notifyError(res);
      return false;
    }
    toast.success(`Renamed to "${nextName}"`);
    await mutate();
    return true;
  }

  function rowActions(cat: ToolCategoryDTO): RowAction[] {
    const busy = busyId === cat.categoryId;
    return [
      { label: "Rename", icon: Pencil, onSelect: () => setRenaming(cat), disabled: busy },
      {
        label: cat.isActive ? "Deactivate" : "Activate",
        icon: cat.isActive ? Pause : Play,
        onSelect: () => void patch(cat, { isActive: !cat.isActive }, `${cat.isActive ? "Deactivated" : "Activated"} "${cat.name}"`),
        disabled: busy,
      },
    ];
  }

  return (
    <div className="grid max-w-3xl gap-card">
      {kinds}
      {result && !result.ok && <ErrorNotice message="The categories didn't load." onRetry={() => void mutate()} />}
      <SectionHeading
        aside={
          <Button size="sm" icon={Plus} onClick={() => setAdding(true)}>
            Add
          </Button>
        }
      >
        Tool categories
      </SectionHeading>
      {isLoading ? (
        <div role="status" aria-label="Loading categories" className="grid gap-row">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-17" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState title="No categories yet" hint="Add one, such as Ladders, before adding tools" />
      ) : (
        <ul className="grid gap-row">
          {visible.map((cat) => (
            <li key={cat.categoryId}>
              <ListRow
                leading={<IconTile icon={Wrench} />}
                title={cat.name}
                subtitle={`Short code ${cat.codePrefix}`}
                status={<StatusTag tone={cat.isActive ? "active" : "done"}>{cat.isActive ? "Active" : "Inactive"}</StatusTag>}
                actions={<RowActionsMenu actions={rowActions(cat)} label={`Actions for ${cat.name}`} />}
              />
            </li>
          ))}
        </ul>
      )}
      <Card>
        <Toggle checked={showInactive} onChange={setShowInactive} label="Show inactive categories" />
      </Card>

      <Sheet
        open={adding}
        onClose={() => setAdding(false)}
        title="New tool category"
        footer={
          <>
            <Button variant="raised" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" form="tool-category" disabled={!name.trim() || !prefix.trim()} loading={busyId === "__new"}>
              Add category
            </Button>
          </>
        }
      >
        <form
          id="tool-category"
          className="grid gap-card"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <Field id="tool-category-name" label="Name">
            <TextInput id="tool-category-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ladders, for example" />
          </Field>
          <Field id="tool-category-code" label="Short code" hint="Up to 8 letters. It starts the code of every tool in this category.">
            <TextInput
              id="tool-category-code"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value.toUpperCase())}
              maxLength={8}
              autoCapitalize="characters"
              autoCorrect="off"
              placeholder="LAD"
            />
          </Field>
        </form>
      </Sheet>
      <RenameModal
        open={renaming !== null}
        noun="Tool category"
        currentName={renaming?.name ?? ""}
        onClose={() => setRenaming(null)}
        onSubmit={submitRename}
      />
    </div>
  );
}
