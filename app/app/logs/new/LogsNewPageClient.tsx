"use client";

import { useMemo, useState } from "react";
import { MapPin, Plus } from "lucide-react";

import { CategoryPicker, type CategoryOption } from "@/components/logs/CategoryPicker";
import { SiteBar } from "@/components/logs/SiteBar";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ListRow } from "@/components/ui/ListRow";
import { EmptyState, ErrorNotice, PageHeading, PageStack } from "@/components/ui/page-primitives";
import { IconTile } from "@/components/ui/Surface";
import { useLeaveWhenSignedOut } from "@/lib/client/signedOut";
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
  const { sites, asking, problem, retry } = useSites(initialSites);
  useLeaveWhenSignedOut(problem);
  const canCreateSite = can(role, "site:create");
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(siteId ?? null);

  // The page's own list may know a newer site than the one in memory, so it
  // counts until the server has answered. A site missing after that is gone.
  const selectedSite = useMemo(
    () => [...sites, ...(asking ? initialSites : [])].find((s) => s.siteId === selectedSiteId) ?? null,
    [sites, asking, initialSites, selectedSiteId],
  );
  const notice = problem && <ErrorNotice message="This page may be out of date." onRetry={retry} />;

  if (!selectedSite) {
    // Step 1: choose the site.
    return (
      <PageStack>
        <PageHeading title="New log" subtitle="Which site is it for?" />
        {notice}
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
          {notice}
          <CategoryPicker
            initialCategories={initialCategories}
            role={role}
            siteId={selectedSite.siteId}
            hrefFor={(c) => `/app/logs/new/${c.categoryId}?siteId=${encodeURIComponent(selectedSite.siteId)}`}
          />
        </div>
        <div>
          <LoggedToday siteId={selectedSite.siteId} />
        </div>
      </div>
    </>
  );
}
