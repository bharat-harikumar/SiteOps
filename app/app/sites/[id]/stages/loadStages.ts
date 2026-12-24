import { buildStageSummary, type StageSummaryRow } from "@/lib/catalog/stageSummaryView";
import { db } from "@/lib/db/client";
import { loadActiveCatalogNames } from "@/lib/db/queries/catalogLists";
import { getStageAggregates } from "@/lib/db/queries/stageSummary";

/** What each work stage of a site cost. The caller has checked that the person may see the site. */
export async function loadStages(siteId: string): Promise<StageSummaryRow[]> {
  // Independent reads; one roundtrip's latency instead of two.
  const [aggregates, catalogOrder] = await Promise.all([
    getStageAggregates(db, siteId),
    loadActiveCatalogNames("Work Stage"),
  ]);
  return buildStageSummary({ aggregates, catalogOrder });
}
