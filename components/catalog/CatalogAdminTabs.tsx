"use client";

import { useEffect, useState } from "react";

import { CatalogManager } from "@/components/catalog/CatalogManager";
import { UnitsManager } from "@/components/catalog/UnitsManager";
import { ToolCatalogManager } from "@/components/tools/ToolCatalogManager";
import { Segmented } from "@/components/ui/Segmented";

const TABS = [
  { value: "operations", label: "Operations" },
  { value: "units", label: "Units" },
  { value: "tools", label: "Tools" },
] as const;
type Tab = (typeof TABS)[number]["value"];

export function CatalogAdminTabs() {
  const [tab, setTab] = useState<Tab>("operations");

  // Read after the first paint so the server and browser render the same markup.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("tab")?.toLowerCase();
    const found = TABS.find((t) => t.value === param);
    if (found) setTab(found.value);
  }, []);

  function selectTab(t: Tab) {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(null, "", url.toString());
  }

  const tabs = <Segmented<Tab> label="Catalog section" value={tab} onChange={selectTab} options={TABS} />;

  if (tab === "operations") return <CatalogManager tabs={tabs} />;
  if (tab === "units") return <UnitsManager tabs={tabs} />;
  return (
    <div className="flex flex-col gap-card">
      {tabs}
      <ToolCatalogManager />
    </div>
  );
}
