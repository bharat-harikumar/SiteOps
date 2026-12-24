"use client";

import { Wrench } from "lucide-react";

import { ErrorNotice } from "@/components/ui/page-primitives";
import { ListRow } from "@/components/ui/ListRow";
import { IconTile } from "@/components/ui/Surface";
import { useSiteTools } from "@/lib/client/tools";

export function SiteToolsCard({ siteId }: { siteId: string }) {
  const { data: result, isLoading, mutate } = useSiteTools(siteId);
  const data = result?.ok ? result.data : null;
  const summary = data
    ? data.itemCount === 0
      ? "No tools at this site"
      : `${data.itemCount} ${data.itemCount === 1 ? "item" : "items"} across ${data.toolTypeCount} tool ${data.toolTypeCount === 1 ? "type" : "types"}`
    : isLoading
      ? "Loading tools…"
      : "Tools unavailable";
  return (
    <>
      <ListRow
        href={`/app/sites/${encodeURIComponent(siteId)}/tools`}
        leading={<IconTile icon={Wrench} />}
        title="Tools"
        subtitle={summary}
      />
      {result && !result.ok && <ErrorNotice message="The tools summary didn't load." onRetry={() => void mutate()} />}
    </>
  );
}
