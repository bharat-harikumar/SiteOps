import { isNull } from 'drizzle-orm';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { TransferForm } from '@/components/transfers/TransferForm';
import { PageHeading, PageStack } from '@/components/ui/page-primitives';
import { Card } from '@/components/ui/Surface';
import { safeGetSessionFromHeaders } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { sites } from '@/lib/db/schema';

export const dynamic = 'force-dynamic';

export default async function TransfersNewPage({
  searchParams,
}: {
  searchParams: Promise<{ fromSite?: string }>;
}) {
  const session = await safeGetSessionFromHeaders(await headers());
  if (!session) redirect('/auth/sign-in');

  if (session.user.role !== 'Supervisor') {
    return (
      <PageStack className="mx-auto w-full max-w-2xl">
        <Card>
          <PageHeading title="Supervisors only" subtitle="Cross-site transfers can only be requested by Supervisors" />
        </Card>
      </PageStack>
    );
  }

  const { fromSite } = await searchParams;
  const all = await db.select().from(sites).where(isNull(sites.archivedAt));
  const options = all.map((s) => ({
    siteId: s.siteId,
    name: s.name,
    location: s.location,
  }));

  return <TransferForm sites={options} defaultFromSiteId={fromSite} />;
}
