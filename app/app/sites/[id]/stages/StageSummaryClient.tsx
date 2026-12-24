"use client";

import { ChevronLeft } from "lucide-react";
import { useState } from "react";

import { formatCurrency } from "@/components/operations/entryFormat";
import { Amount } from "@/components/ui/Amount";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Surface";
import { StackBar } from "@/components/ui/marks/StackBar";
import { EmptyState, PageHeading, PageStack } from "@/components/ui/page-primitives";
import type { StageSummaryRow } from "@/lib/catalog/stageSummaryView";
import { requestJson } from "@/lib/http/client";
import type { StageCompositionRow } from "@/lib/db/queries/stageSummary";

import { StageCard } from "./StageCard";

export default function StageSummaryClient({
  siteId,
  siteName,
  budget,
  rows,
}: {
  siteId: string;
  siteName: string;
  budget: number | null;
  rows: StageSummaryRow[];
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [detail, setDetail] = useState<Record<string, StageCompositionRow[]>>({});
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  const tracked = rows.reduce((sum, r) => sum + r.total, 0);

  async function toggle(row: StageSummaryRow) {
    if (openKey === row.key) {
      setOpenKey(null);
      return;
    }
    setOpenKey(row.key);
    if (detail[row.key]) return; // already fetched; re-expanding must not refetch

    setLoadingKey(row.key);
    try {
      // requestJson unwraps the { success, data } envelope and gives up after
      // REQUEST_TIMEOUT_MS, so a stalled connection can't spin forever.
      const res = await requestJson<{ rows?: StageCompositionRow[] }>(
        `/api/sites/${siteId}/stages/${encodeURIComponent(row.key)}`,
      );
      if (!res.ok) throw new Error(res.message);
      setDetail((d) => ({ ...d, [row.key]: res.data?.rows ?? [] }));
    } catch {
      // Leave the key unset so a retry re-fetches rather than caching a failure.
      setDetail((d) => {
        const next = { ...d };
        delete next[row.key];
        return next;
      });
    } finally {
      setLoadingKey((k) => (k === row.key ? null : k));
    }
  }

  return (
    <PageStack>
      <div>
        <ButtonLink href={`/app/sites/${siteId}`} variant="raised" size="sm" icon={ChevronLeft}>
          Back to site
        </ButtonLink>
      </div>
      <PageHeading title="Work Stages" subtitle={<span className="[overflow-wrap:anywhere]">{siteName}</span>} />

      <div className="grid gap-card lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-start">
        <Card className="grid gap-4">
          <p className="text-sm text-ink-muted">
            <b className="num text-lg font-semibold text-ink">
              <Amount>{formatCurrency(tracked)}</Amount>
            </b>{" "}
            tracked
            {budget ? (
              <>
                {" of "}
                <Amount>{formatCurrency(budget)}</Amount> budget
              </>
            ) : null}
          </p>
          {tracked > 0 && (
            <div data-amount-chart="">
              <StackBar
                label="Cost by stage"
                parts={rows.map((row) => ({ key: row.key, label: row.label, value: row.total }))}
              />
            </div>
          )}
        </Card>

        {rows.length === 0 ? (
          <EmptyState title="No entries logged for this site yet" />
        ) : (
          <ul className="grid gap-2.5">
            {rows.map((row) => (
              <StageCard
                key={row.key}
                row={row}
                budget={budget}
                tracked={tracked}
                open={openKey === row.key}
                loading={loadingKey === row.key}
                detail={detail[row.key]}
                onToggle={() => toggle(row)}
              />
            ))}
          </ul>
        )}
      </div>
    </PageStack>
  );
}
