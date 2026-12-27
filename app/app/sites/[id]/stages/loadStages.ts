import { cache } from "react";

import { buildStageSummary, type StageSummaryRow } from "@/lib/catalog/stageSummaryView";
import { db } from "@/lib/db/client";
import { loadActiveCatalogNames } from "@/lib/db/queries/catalogLists";
import { getStageList } from "@/lib/db/queries/siteStages";
import { getStageAggregates } from "@/lib/db/queries/stageSummary";
import type { SiteStages } from "@/lib/stages/progress";

import { buildSiteStages } from "./stageView";

/**
 * What each work stage of a site cost, and the site's own stage list. Read once
 * per page, however many parts of it ask. The caller has checked that the
 * person may see the site.
 */
export const loadStages = cache(async (siteId: string): Promise<{ rows: StageSummaryRow[]; stages: SiteStages }> => {
  // Independent reads; one roundtrip's latency instead of three.
  const [aggregates, catalog, list] = await Promise.all([
    getStageAggregates(db, siteId),
    loadActiveCatalogNames("Work Stage"),
    getStageList(siteId),
  ]);
  const rows = buildStageSummary({ aggregates, catalogOrder: catalog });
  return { rows, stages: buildSiteStages({ rows, catalog, list }) };
});
