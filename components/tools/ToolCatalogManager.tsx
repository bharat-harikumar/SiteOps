"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { toast } from "sonner";

import { RenameModal } from "@/components/catalog/RenameModal";
import { RowActionsMenu, type RowAction } from "@/components/catalog/RowActionsMenu";
import { Button } from "@/components/ui/Button";
import { ListRow } from "@/components/ui/ListRow";
import { SearchInput } from "@/components/ui/SearchInput";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import { IconTile } from "@/components/ui/Surface";
import { EmptyState, ErrorNotice, SectionHeading, Skeleton } from "@/components/ui/page-primitives";
import { ToolAddModal } from "@/components/tools/ToolAddModal";
import { ToolCategoryManager } from "@/components/tools/ToolCategoryManager";
import { useToolCategories, useToolMutations, useTools, type ToolDTO } from "@/lib/client/tools";
import { confirmDialog } from "@/lib/ui/confirm";
import { notifyError } from "@/lib/ui/toast";

type Section = "tools" | "categories";

export function ToolCatalogManager() {
  const [section, setSection] = useState<Section>("tools");

  const kinds = (
    <Segmented<Section>
      label="Tools or categories"
      value={section}
      onChange={setSection}
      options={[
        { value: "tools", label: "Tools" },
        { value: "categories", label: "Categories" },
      ]}
    />
  );
  return section === "tools" ? <ToolsList kinds={kinds} /> : <ToolCategoryManager kinds={kinds} />;
}

function ToolsList({ kinds }: { kinds: ReactNode }) {
  const { data: result, mutate, isLoading } = useTools();
  const { data: catResult } = useToolCategories();
  const { patchTool, deleteTool } = useToolMutations();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [renameTarget, setRenameTarget] = useState<ToolDTO | null>(null);

  const tools = result?.ok ? result.data.tools : [];
  const categories = (catResult?.ok ? catResult.data.categories : []).filter((c) => c.isActive);
  const catName = (id: string) => categories.find((c) => c.categoryId === id)?.name ?? "No category";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools.filter((t) => {
      if (categoryFilter && t.categoryId !== categoryFilter) return false;
      if (q && !t.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tools, query, categoryFilter]);

  async function submitRename(next: string) {
    if (!renameTarget) return false;
    setBusyId(renameTarget.toolId);
    const res = await patchTool(renameTarget.toolId, { name: next });
    setBusyId(null);
    if (!res.ok) {
      notifyError(res);
      return false;
    }
    toast.success(`Renamed to "${next}"`);
    await mutate();
    return true;
  }

  async function remove(tool: ToolDTO) {
    const confirmed = await confirmDialog({
      title: "Delete this tool?",
      message: `"${tool.name}" leaves your tools list. Its movement history is kept.`,
      confirmLabel: "Delete tool",
      cancelLabel: "Cancel",
      tone: "danger",
    });
    if (!confirmed) return;

    setBusyId(tool.toolId);
    let res = await deleteTool(tool.toolId, false);
    if (!res.ok && res.kind === "api_error" && res.status === 409) {
      const forceConfirmed = await confirmDialog({
        title: "Some are still at sites",
        message: `Return every "${tool.name}" to the godown and delete it anyway?`,
        confirmLabel: "Return all and delete",
        cancelLabel: "Cancel",
        tone: "danger",
      });
      if (forceConfirmed) {
        res = await deleteTool(tool.toolId, true);
      } else {
        setBusyId(null);
        return;
      }
    }
    setBusyId(null);
    if (!res.ok) return notifyError(res);
    toast.success(`Deleted "${tool.name}"`);
    await mutate();
  }

  function rowActions(tool: ToolDTO): RowAction[] {
    const busy = busyId === tool.toolId;
    return [
      { label: "Rename", icon: Pencil, onSelect: () => setRenameTarget(tool), disabled: busy },
      { label: "Delete", icon: Trash2, tone: "text-danger", onSelect: () => void remove(tool), disabled: busy },
    ];
  }

  const failed = Boolean(result && !result.ok);

  return (
    <div className="grid max-w-3xl gap-card">
      {kinds}
      {failed && <ErrorNotice message="The tools didn't load." onRetry={() => void mutate()} />}
      <SearchInput label="Search tools" placeholder="Search tools" value={query} onChange={setQuery} />
      <Select
        value={categoryFilter}
        onChange={setCategoryFilter}
        aria-label="Category"
        options={[
          { value: "", label: "All categories" },
          ...categories.map((c) => ({ value: c.categoryId, label: c.name })),
        ]}
      />
      <SectionHeading
        aside={
          <Button size="sm" icon={Plus} onClick={() => setAddOpen(true)}>
            Add
          </Button>
        }
      >
        Tools
      </SectionHeading>
      {isLoading ? (
        <div role="status" aria-label="Loading tools" className="grid gap-row">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-17" />
          ))}
        </div>
      ) : filtered.length === 0 && !failed ? (
        tools.length === 0 ? (
          <EmptyState title="No tools yet" hint="Add your first company tool to start tracking stock" />
        ) : (
          <EmptyState title="No matching tools" hint="Try another name or category" />
        )
      ) : (
        <ul className="grid gap-row">
          {filtered.map((tool) => (
            <li key={tool.toolId}>
              <ListRow
                leading={<IconTile icon={Wrench} />}
                title={tool.name}
                subtitle={`${catName(tool.categoryId)}, ${tool.free} in godown, ${tool.totalQuantity - tool.free} at sites`}
                actions={<RowActionsMenu actions={rowActions(tool)} label={`Actions for ${tool.name}`} />}
              />
            </li>
          ))}
        </ul>
      )}

      <ToolAddModal open={addOpen} onClose={() => setAddOpen(false)} categories={categories} onCreated={mutate} />
      <RenameModal
        open={Boolean(renameTarget)}
        noun="Tool"
        currentName={renameTarget?.name ?? ""}
        onClose={() => setRenameTarget(null)}
        onSubmit={submitRename}
      />
    </div>
  );
}
