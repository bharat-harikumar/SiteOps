import { eq } from "drizzle-orm";
import dynamicImport from "next/dynamic";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

// Lazy chunk for the heavy entry form so the route shell ships less JS up front.
const EntryForm = dynamicImport(() =>
  import("@/components/logs/EntryForm").then((m) => m.EntryForm),
);
import {
  ENTRY_TYPE_TO_CATEGORY_NAME,
  mapEntryToFormValues,
} from "@/components/logs/mapEntryToFormValues";
import { isEntryType } from "@/components/logs/entryTypes";
import { PageHeading } from "@/components/ui/page-primitives";
import { checkOwnership } from "@/lib/auth/ownership";
import { safeGetSessionFromHeaders } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { getEntryById } from "@/lib/db/queries/entries";
import { getStageList } from "@/lib/db/queries/siteStages";
import { getSiteById } from "@/lib/db/queries/sites";
import { categories } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function LogsEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ entryId: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const session = await safeGetSessionFromHeaders(await headers());
  if (!session) redirect("/auth/sign-in");
  if (session.user.role !== "Supervisor" && session.user.role !== "Admin") {
    redirect("/app/dashboard");
  }

  const { entryId } = await params;
  const { type } = await searchParams;
  if (!isEntryType(type)) notFound();

  const entry = await getEntryById(entryId, type);
  if (!entry) notFound();

  const ownerId =
    (entry as any).createdBy ?? (entry as any).reportedBy ?? null;
  if (!checkOwnership(session.user, ownerId)) notFound();

  const categoryName = ENTRY_TYPE_TO_CATEGORY_NAME[type];
  let categoryId = "";
  if (type !== "incident" && type !== "expense") {
    const catRows = await db
      .select()
      .from(categories)
      .where(eq(categories.name, categoryName));
    const category = catRows[0];
    if (!category) notFound();
    categoryId = category.categoryId;
  }

  const initialValues = mapEntryToFormValues(
    entry as Record<string, unknown>,
    type,
    categoryId,
  );
  const entrySiteId = (entry as any).siteId as string | undefined;

  const site = entrySiteId ? await getSiteById(entrySiteId) : null;
  // An entry stays its author's after the site moves to someone else; the site's stages do not.
  const siteStages = site && checkOwnership(session.user, site.supervisorId) ? await getStageList(site.siteId) : [];

  return (
    <>
      <PageHeading title={`Edit ${type}`} subtitle={site?.name} />
      <EntryForm
        categoryId={categoryId}
        categoryName={categoryName}
        siteId={entrySiteId}
        entryId={entryId}
        initialValues={initialValues}
        siteStages={siteStages}
        entryCreatedAt={
          (entry as any).createdAt ? String((entry as any).createdAt) : null
        }
      />
    </>
  );
}
