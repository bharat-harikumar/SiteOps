import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { loadRequestNames } from '@/components/requests/requestNames';
import { can } from '@/lib/auth/capabilities';
import { safeGetSessionFromHeaders } from '@/lib/auth/session';
import { listFieldRequests } from '@/lib/db/queries/fieldRequests';
import { getResourceRequestsFor } from '@/lib/db/queries/resourceRequests';
import { listTransfersFor } from '@/lib/db/queries/transfersList';

import { ApprovalsClient } from './ApprovalsClient';

export const dynamic = 'force-dynamic';
// Going back to this tab shows the last copy at once; its data then refreshes itself. 12 hours.
export const unstable_dynamicStaleTime = 43200;

// Server-rendered initial data (audit F16); the lists refresh themselves after.
//
// /app/admin/* is already gated by app/app/admin/layout.tsx; the checks below
// are the per-page repeat the F16 rules ask for, and they run BEFORE any query,
// so no approval data reaches the HTML for a non-admin.
export default async function AdminApprovalsPage() {
  const session = await safeGetSessionFromHeaders(await headers());
  if (!session) {
    redirect('/auth/sign-in');
  }
  if (!can(session.user.role, 'resource_request:approve')) notFound();
  if (!can(session.user.role, 'field_request:read')) notFound();

  const [resourceRequests, fieldRequests, transfers, names] = await Promise.all([
    getResourceRequestsFor(session.user),
    listFieldRequests(),
    listTransfersFor(session.user),
    loadRequestNames(),
  ]);

  return (
    <ApprovalsClient
      fieldRequests={fieldRequests}
      resourceRequests={resourceRequests}
      transfers={transfers}
      names={names}
    />
  );
}
