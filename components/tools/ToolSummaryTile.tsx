"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { useToolDashboard } from "@/lib/client/tools";

// Home card for the tool hub: how many tools are in the godown and at sites,
// opening /app/tools. Rendered only when the caller has confirmed
// `can(role, 'tool:read')`.
export function ToolSummaryTile() {
  const { data: result, isLoading } = useToolDashboard();
  const totals = result?.ok ? result.data : null;
  const show = (value: number | undefined) => value ?? (isLoading ? "…" : "—");

  return (
    <Link href="/app/tools" className="pressable raised block rounded-card p-card">
      <span className="flex items-center justify-between">
        <span className="text-lg font-semibold">Company Tools</span>
        <ArrowUpRight className="size-5 text-ink-muted" strokeWidth={1.7} aria-hidden />
      </span>
      <span className="mt-4 flex gap-8">
        <Figure value={show(totals?.free)} label="In godown" />
        <Figure value={show(totals?.deployed)} label="At sites" />
      </span>
    </Link>
  );
}

function Figure({ value, label }: { value: number | string; label: string }) {
  return (
    <span>
      <span className="num block text-[1.75rem] font-semibold leading-none tracking-tight">{value}</span>
      <span className="mt-1.5 block text-sm text-ink-muted">{label}</span>
    </span>
  );
}
