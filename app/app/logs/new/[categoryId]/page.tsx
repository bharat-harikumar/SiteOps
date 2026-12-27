import { eq } from "drizzle-orm";
import dynamicImport from "next/dynamic";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { resolveEntryKind } from "@/components/logs/entryFieldRegistry";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { PageHeading } from "@/components/ui/page-primitives";
import { SiteBar } from "@/components/logs/SiteBar";

// Code-split the two entry forms (446 + ~210 LOC). Only one renders per request,
// so the browser downloads just the matching chunk. SSR stays on (default) — no
// hydration/SEO regression, only a lighter initial bundle for this route.
const DynamicEntryForm = dynamicImport(() =>
  import("@/components/logs/DynamicEntryForm").then((m) => m.DynamicEntryForm),
);
const EntryForm = dynamicImport(() =>
  import("@/components/logs/EntryForm").then((m) => m.EntryForm),
);
import { safeGetSessionFromHeaders } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { categories } from "@/lib/db/schema";
import { getStageList } from "@/lib/db/queries/siteStages";
import { getSiteById } from "@/lib/db/queries/sites";
import { reportingSiteFor } from "@/lib/nav/reportingSite";

export const dynamic = "force-dynamic";

export default async function LogsNewCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ categoryId: string }>;
  searchParams: Promise<{ siteId?: string }>;
}) {
  const session = await safeGetSessionFromHeaders(await headers());
  if (!session) redirect("/auth/sign-in");
  if (session.user.role !== "Supervisor" && session.user.role !== "Admin") {
    redirect("/app/dashboard");
  }

  const { categoryId } = await params;
  const { siteId } = await searchParams;

  const [rows, siteRow] = await Promise.all([
    db.select().from(categories).where(eq(categories.categoryId, categoryId)),
    // Excludes archived/deleted sites; ownership is checked by reportingSiteFor.
    siteId ? getSiteById(siteId) : Promise.resolve(null),
  ]);
  const category = rows[0];
  if (!category) notFound();
  const reportingSite = reportingSiteFor(siteRow, {
    id: session.user.id,
    role: session.user.role as "Admin" | "Supervisor",
  });

  const siteStages = reportingSite && siteId ? await getStageList(siteId) : [];

  return (
    <>
      <PageHeading title={category.name} subtitle="New log" />
      <SiteBar
        site={reportingSite}
        action={
          <ButtonLink variant="raised" size="sm" href="/app/logs/new" aria-label={reportingSite ? "Change site" : undefined}>
            {reportingSite ? "Change" : "Choose site"}
          </ButtonLink>
        }
      />
      {!reportingSite ? null : resolveEntryKind(category.name) === "dynamic" ? (
        <DynamicEntryForm categoryId={category.categoryId} categoryName={category.name} siteId={siteId} />
      ) : (
        <EntryForm categoryId={category.categoryId} categoryName={category.name} siteId={siteId} siteStages={siteStages} />
      )}
    </>
  );
}
