import { isNull } from 'drizzle-orm';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { loadRequestNames } from '@/components/requests/requestNames';
import { TransferForm } from '@/components/transfers/TransferForm';
import { TransfersToReview } from '@/components/transfers/TransferReview';
import { safeGetSessionFromHeaders } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { listTransfersFor } from '@/lib/db/queries/transfersList';
import { sites } from '@/lib/db/schema';

export const dynamic = 'force-dynamic';
// Kept for 5 minutes only: no endpoint refreshes the list of every site this form offers.
export const unstable_dynamicStaleTime = 300;

export default async function TransfersNewPage({
  searchParams,
}: {
  searchParams: Promise<{ fromSite?: string }>;
}) {
  const session = await safeGetSessionFromHeaders(await headers());
  if (!session) redirect('/auth/sign-in');

  // Only a supervisor can ask for a transfer. An admin comes here to answer them.
  if (session.user.role !== 'Supervisor') {
    const [transfers, names] = await Promise.all([listTransfersFor(session.user), loadRequestNames()]);
    return <TransfersToReview transfers={transfers} names={names} />;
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
