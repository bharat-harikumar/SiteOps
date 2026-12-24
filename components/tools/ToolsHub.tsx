"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState, ErrorNotice, PageHeading, SectionHeading, Skeleton } from "@/components/ui/page-primitives";
import { ToolAddModal } from "./ToolAddModal";
import { ToolDashboardStrip } from "./ToolDashboardStrip";
import { ToolLedgerDrawer } from "./ToolLedgerDrawer";
import {
  ToolMovementForm,
  type MovementDraft,
  type MovementOperation,
} from "./ToolMovementForm";
import { ToolRow } from "./ToolRow";
import {
  useToolCategories,
  useTools,
  useToolMutations,
} from "@/lib/client/tools";
import { useApiResult } from "@/lib/http/useApiQuery";

export function ToolsHub() {
  const [query, setQuery] = useState("");
  const inventory = useTools();
  const categoriesQuery = useToolCategories();
  const locations =
    useApiResult<{ siteId: string; name: string }[]>("/api/sites");
  const [operation, setOperation] = useState<MovementOperation | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const { moveTool, revalidateTools } = useToolMutations();
  const tools = inventory.data?.ok ? inventory.data.data.tools : [];
  const categories = categoriesQuery.data?.ok
    ? categoriesQuery.data.data.categories
    : [];
  const sites = locations.data?.ok ? locations.data.data : [];
  const matches = tools.filter((tool) =>
    tool.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const selectedHistory = tools.find((tool) => tool.toolId === historyId);
  const choices = tools.map((tool) => ({
    ...tool,
    available:
      operation?.action === "add"
        ? Math.max(0, 1_000_000 - tool.totalQuantity)
        : tool.free,
  }));

  async function submit(draft: MovementDraft) {
    const common = {
      expectedVersion: draft.expectedVersion,
      quantity: draft.quantity,
      note: draft.note,
    };
    if (operation?.action === "add")
      return moveTool(draft.toolId, { ...common, kind: "add_stock" });
    if (operation?.action === "remove")
      return moveTool(draft.toolId, { ...common, kind: "remove_stock" });
    return moveTool(draft.toolId, {
      ...common,
      kind: "send_to_site",
      targetSiteId: draft.targetSiteId,
    });
  }

  const loaded = inventory.data?.ok;
  const count = query.trim() ? matches.length : tools.length;

  return (
    <>
      <PageHeading title="Tools" subtitle="All company tools" />
      <div className="cols">
        <div>
          <div className="grid gap-card max-lg:order-1">
            <SearchInput label="Search company tools" placeholder="Search tools" value={query} onChange={setQuery} />
            <SectionHeading
              aside={
                <ButtonLink variant="link" href="/app/admin/catalog?tab=tools">
                  Edit catalog
                </ButtonLink>
              }
            >
              {loaded ? `${count} ${query.trim() ? "matching " : ""}tool ${count === 1 ? "type" : "types"}` : "Tool types"}
            </SectionHeading>
            {!inventory.data ? (
              <div role="status" aria-label="Loading tools" className="grid gap-card">
                {[0, 1, 2].map((row) => (
                  <Skeleton key={row} className="h-31" />
                ))}
              </div>
            ) : !loaded ? (
              <ErrorNotice message="Couldn't load company tools" onRetry={() => void inventory.mutate()} />
            ) : matches.length === 0 ? (
              query.trim() ? (
                <EmptyState
                  title="No matching tools"
                  hint="Try another name"
                  action={
                    <Button variant="link" onClick={() => setQuery("")}>
                      Clear search
                    </Button>
                  }
                />
              ) : (
                <EmptyState title="No tool types yet" hint="Add your first one, with how many are in the godown" />
              )
            ) : (
              matches.map((tool) => (
                <ToolRow
                  key={tool.toolId}
                  tool={tool}
                  sites={sites}
                  categoryName={categories.find((category) => category.categoryId === tool.categoryId)?.name ?? "Tool"}
                  onAction={(action) =>
                    action === "history" ? setHistoryId(tool.toolId) : setOperation({ action, toolId: tool.toolId })
                  }
                />
              ))
            )}
          </div>
        </div>
        <div>
          <ToolDashboardStrip />
          <Button variant="raised" icon={Plus} onClick={() => setAddOpen(true)}>
            New tool type
          </Button>
        </div>
      </div>
      <ToolMovementForm
        operation={operation}
        tools={choices}
        sites={sites}
        loading={
          operation?.action === "send" && locations.isLoading && !locations.data
        }
        error={Boolean(
          operation?.action === "send" && locations.data && !locations.data.ok,
        )}
        onRetry={() => void locations.mutate()}
        onSubmit={submit}
        onRefresh={revalidateTools}
        onClose={() => setOperation(null)}
      />
      <ToolLedgerDrawer
        toolId={historyId}
        toolName={selectedHistory?.name ?? "Tool"}
        siteName={(id) =>
          sites.find((site) => site.siteId === id)?.name ?? "Site"
        }
        onClose={() => setHistoryId(null)}
        allowClear={false}
      />
      <ToolAddModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        categories={categories}
        onCreated={revalidateTools}
        categoriesLoading={categoriesQuery.isLoading && !categoriesQuery.data}
        categoriesError={Boolean(
          categoriesQuery.data && !categoriesQuery.data.ok,
        )}
        onRetryCategories={() => void categoriesQuery.mutate()}
      />
    </>
  );
}
