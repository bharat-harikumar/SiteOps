"use client";

import { useMemo, useState } from "react";
import { MapPin, Plus } from "lucide-react";

import { CategoryPicker, type CategoryOption } from "@/components/logs/CategoryPicker";
import { SiteBar } from "@/components/logs/SiteBar";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ListRow } from "@/components/ui/ListRow";
import { EmptyState, PageHeading, PageStack } from "@/components/ui/page-primitives";
import { IconTile } from "@/components/ui/Surface";
import { useSites, type SiteOption } from "@/lib/client/sites";
import { can } from "@/lib/auth/capabilities";

import { LoggedToday } from "./LoggedToday";

type Props = {
  initialCategories: CategoryOption[];
  initialSites: SiteOption[];
  siteId?: string;
  role: "Admin" | "Supervisor";
};

export function LogsNewPageClient({ initialCategories, initialSites, siteId, role }: Props) {
  const sites = useSites(initialSites);
  const canCreateSite = can(role, "site:create");
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(siteId ?? null);

  const selectedSite = useMemo(
    () => sites.find((s) => s.siteId === selectedSiteId) ?? null,
    [sites, selectedSiteId],
  );

  if (!selectedSiteId) {
    // Step 1: choose the site.
    return (
      <PageStack>
        <PageHeading title="New log" subtitle="Which site is it for?" />
        {sites.length === 0 && (
          <EmptyState
            title="No sites yet"
            hint={canCreateSite ? "Add a site first, then log work on it" : "Your admin will add you to a site"}
          />
        )}
        <ul className="grid gap-row lg:grid-cols-2">
          {sites.map((site) => (
            <li key={site.siteId}>
              <ListRow
                onClick={() => setSelectedSiteId(site.siteId)}
                leading={<IconTile icon={MapPin} />}
                title={site.name}
                subtitle={site.location}
              />
            </li>
          ))}
        </ul>
        {canCreateSite && (
          <ButtonLink href="/app/sites/new" variant="raised" icon={Plus}>
            Add site
          </ButtonLink>
        )}
      </PageStack>
    );
  }

  // Step 2: choose the type.
  return (
    <>
      <PageHeading title="New log" subtitle="What are you logging?" />
      <SiteBar
        site={selectedSite}
        action={
          <Button variant="raised" size="sm" aria-label="Change site" onClick={() => setSelectedSiteId(null)}>
            Change
          </Button>
        }
      />
      <div className="cols">
        <div>
          <CategoryPicker
            initialCategories={initialCategories}
            role={role}
            siteId={selectedSiteId}
            hrefFor={(c) => `/app/logs/new/${c.categoryId}?siteId=${encodeURIComponent(selectedSiteId)}`}
          />
        </div>
        <div>
          <LoggedToday siteId={selectedSiteId} />
        </div>
      </div>
    </>
  );
}
