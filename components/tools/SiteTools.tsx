"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, PackagePlus, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { Sheet } from "@/components/ui/Sheet";
import { Card, Tile } from "@/components/ui/Surface";
import { EmptyState, ErrorNotice, PageHeading, Skeleton } from "@/components/ui/page-primitives";
import {
  useSiteTools,
  useSiteToolReceiveOptions,
  useSiteToolMovements,
  useToolMutations,
} from "@/lib/client/tools";
import { useApiResult } from "@/lib/http/useApiQuery";
import { ToolHistory } from "./ToolHistory";
import {
  ToolMovementForm,
  type MovementDraft,
  type MovementOperation,
  type MovementToolChoice,
} from "./ToolMovementForm";

export function SiteTools({
  siteId,
  siteName,
}: {
  siteId: string;
  siteName: string;
}) {
  const inventory = useSiteTools(siteId);
  const { data: result } = inventory;
  const data = result?.ok ? result.data : null;
  const [query, setQuery] = useState("");
  const [operation, setOperation] = useState<MovementOperation | null>(null);
  const [history, setHistory] = useState(false);
  const [offset, setOffset] = useState(0);
  const receive = useSiteToolReceiveOptions(
    operation?.action === "receive" ? siteId : null,
  );
  const ledger = useSiteToolMovements(history ? siteId : null, offset);
  const locations = useApiResult<{ siteId: string; name: string }[]>(
    operation?.action === "transfer" ? "/api/sites" : null,
  );
  const destinations = locations.data?.ok
    ? locations.data.data.filter((site) => site.siteId !== siteId)
    : [];
  const { moveSiteTool, revalidateTools } = useToolMutations();
  const revoked =
    result && !result.ok && [401, 403, 404].includes(result.status ?? 0);
  useEffect(() => {
    if (revoked) {
      setOperation(null);
      setHistory(false);
    }
  }, [revoked]);
  const items =
    data?.items.filter((tool) =>
      tool.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    ) ?? [];
  const choices: MovementToolChoice[] =
    operation?.action === "receive"
      ? receive.data?.ok
        ? receive.data.data.tools.map((tool) => ({
            ...tool,
            available: tool.availableInGodown,
          }))
        : []
      : (data?.items.map((tool) => ({
          ...tool,
          available: tool.quantityHere,
        })) ?? []);

  async function submit(draft: MovementDraft) {
    if (!operation) throw new Error("No movement selected");
    const base = {
      toolId: draft.toolId,
      expectedVersion: draft.expectedVersion,
      quantity: draft.quantity,
      note: draft.note,
    };
    if (operation.action === "transfer")
      return moveSiteTool(siteId, {
        ...base,
        kind: "transfer",
        targetSiteId: draft.targetSiteId,
      });
    return moveSiteTool(siteId, {
      ...base,
      kind: operation.action === "receive" ? "receive" : "return",
    });
  }

  const openReceive = () => setOperation({ action: "receive" });

  return (
    <>
      <PageHeading title="Tools" subtitle={siteName} />
      {!data && inventory.isLoading ? (
        <div role="status" aria-label="Loading site tools" className="mx-auto grid max-w-3xl gap-card">
          <Skeleton className="h-27" />
          <Skeleton className="h-13" />
          <Skeleton className="h-31" />
          <Skeleton className="h-31" />
        </div>
      ) : !data ? (
        <ErrorNotice
          message={revoked ? "This site's tools are no longer available to your account." : "Couldn't load this site's tools."}
          onRetry={() => void inventory.mutate()}
        />
      ) : (
        <div className="cols">
          <div>
            <div className="grid gap-card max-lg:order-1">
              {data.items.length > 5 && (
                <SearchInput label="Search this site's tools" placeholder="Search tools" value={query} onChange={setQuery} />
              )}
              {items.length === 0 ? (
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
                  <EmptyState title="No tools at this site" hint="Receive tools from the godown to get started" />
                )
              ) : (
                items.map((tool) => (
                  <Card as="article" key={tool.toolId}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <h2 className="text-lg font-medium leading-tight tracking-tight">{tool.name}</h2>
                        <p className="mt-0.5 text-sm text-ink-muted">{tool.categoryName}</p>
                      </div>
                      <span className="num shrink-0 text-xl font-medium tracking-tight">{tool.quantityHere} here</span>
                    </div>
                    <div className="mt-3.5 grid grid-cols-2 gap-3">
                      <Button
                        size="sm"
                        variant="raised"
                        icon={Undo2}
                        aria-label="Return to godown"
                        onClick={() => setOperation({ action: "return", toolId: tool.toolId })}
                      >
                        Return
                      </Button>
                      <Button
                        size="sm"
                        variant="raised"
                        icon={ArrowRightLeft}
                        onClick={() => setOperation({ action: "transfer", toolId: tool.toolId })}
                      >
                        Transfer
                      </Button>
                    </div>
                  </Card>
                ))
              )}
            </div>
          </div>
          <div>
            <Tile>
              <p className="num text-[2.75rem] font-medium leading-none tracking-tight">{data.itemCount.toLocaleString("en-IN")}</p>
              <p className="mt-1.75 text-sm opacity-85">
                {data.itemCount === 1 ? "Item" : "Items"} here, of {data.toolTypeCount} {data.toolTypeCount === 1 ? "type" : "types"}
              </p>
            </Tile>
            <Button icon={PackagePlus} onClick={openReceive}>
              Receive from godown
            </Button>
            <Button
              variant="link"
              className="max-lg:order-2"
              onClick={() => {
                setHistory(true);
                setOffset(0);
              }}
            >
              Movement history
            </Button>
          </div>
        </div>
      )}
      <Sheet open={history} onClose={() => setHistory(false)} title="Movement history" description={siteName} closeLabel="Close history">
        <ToolHistory
          movements={ledger.data?.ok ? ledger.data.data.movements : []}
          loading={ledger.isLoading && !ledger.data}
          error={Boolean(ledger.data && !ledger.data.ok)}
          onRetry={() => void ledger.mutate()}
          offset={offset}
          onPage={setOffset}
        />
      </Sheet>
      <ToolMovementForm
        operation={operation}
        tools={choices}
        sites={destinations}
        siteName={siteName}
        loading={
          operation?.action === "receive"
            ? receive.isLoading && !receive.data
            : operation?.action === "transfer"
              ? locations.isLoading && !locations.data
              : false
        }
        error={
          operation?.action === "receive"
            ? Boolean(receive.data && !receive.data.ok)
            : operation?.action === "transfer"
              ? Boolean(locations.data && !locations.data.ok)
              : false
        }
        onRetry={() => {
          void receive.mutate();
          void locations.mutate();
        }}
        onSubmit={submit}
        onRefresh={revalidateTools}
        onClose={() => setOperation(null)}
      />
    </>
  );
}
