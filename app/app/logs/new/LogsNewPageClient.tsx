"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, ChevronRight, Plus } from "lucide-react";

import { CategoryPicker, type CategoryOption } from "@/components/logs/CategoryPicker";
import { ReportingFromCard } from "@/components/logs/ReportingFromCard";
import { Button } from "@/components/ui/Button";
import { ListRow } from "@/components/ui/ListRow";
import { PageHeading, PageStack } from "@/components/ui/page-primitives";
import { IconTile } from "@/components/ui/Surface";

type SiteOption = {
  siteId: string;
  name: string;
  location: string;
};

type Props = {
  initialCategories: CategoryOption[];
  initialSites: SiteOption[];
  siteId?: string;
  role: "Admin" | "Supervisor";
};

export function LogsNewPageClient({ initialCategories, initialSites, siteId, role }: Props) {
  const router = useRouter();
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(siteId ?? null);

  const selectedSite = useMemo(
    () => initialSites.find((s) => s.siteId === selectedSiteId) ?? null,
    [initialSites, selectedSiteId],
  );

  if (!selectedSiteId) {
    // Step 1: choose the site.
    return (
      <PageStack>
        <PageHeading
          title="Where are you reporting from?"
          subtitle="Choose the site this entry is for"
          actions={
            <Button variant="raised" size="sm" icon={Plus} onClick={() => router.push("/app/sites/new")}>
              Add
            </Button>
          }
        />
        <ul className="grid gap-2.5 lg:grid-cols-2">
          {initialSites.map((site) => (
            <li key={site.siteId}>
              <ListRow
                onClick={() => setSelectedSiteId(site.siteId)}
                leading={<IconTile icon={MapPin} />}
                title={site.name}
                subtitle={site.location}
                status={<ChevronRight className="size-5 text-ink-muted" strokeWidth={1.7} aria-hidden />}
              />
            </li>
          ))}
        </ul>
      </PageStack>
    );
  }

  // Step 2: choose the type.
  return (
    <PageStack>
      <ReportingFromCard
        site={selectedSite}
        action={
          <Button variant="raised" size="sm" className="shrink-0" onClick={() => setSelectedSiteId(null)}>
            Change
          </Button>
        }
      />
      <CategoryPicker
        initialCategories={initialCategories}
        role={role}
        siteId={selectedSiteId}
        onSelect={(c) => {
          const qs = `?siteId=${encodeURIComponent(selectedSiteId)}`;
          router.push(`/app/logs/new/${c.categoryId}${qs}`);
        }}
      />
    </PageStack>
  );
}
