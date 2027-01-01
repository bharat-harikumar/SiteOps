import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { can } from '@/lib/auth/capabilities';
import { safeGetSessionFromHeaders } from '@/lib/auth/session';
import { getResourceRequestsFor } from '@/lib/db/queries/resourceRequests';
import { getAllSites, getSitesBySupervisor } from '@/lib/db/queries/sites';

import { ResourceRequestsPageClient } from './ResourceRequestsPageClient';

export const dynamic = 'force-dynamic';
// Going back to this tab shows the last copy at once; its data then refreshes itself. 12 hours.
export const unstable_dynamicStaleTime = 43200;

// Server-rendered with initial data (audit F16). Authorization lives here now:
// the page is reachable by any signed-in user, and getResourceRequestsFor scopes
// the rows by capability exactly as GET /api/requests/resource does.
export default async function ResourceRequestsPage() {
  const session = await safeGetSessionFromHeaders(await headers());
  if (!session) {
    redirect('/auth/sign-in');
  }

  const [initialRequests, sites] = await Promise.all([
    getResourceRequestsFor(session.user),
    can(session.user.role, 'site:read_all') ? getAllSites() : getSitesBySupervisor(session.user.id),
  ]);
  return (
    <ResourceRequestsPageClient
      initialRequests={initialRequests}
      sites={sites.map(({ siteId, name, location }) => ({ siteId, name, location }))}
    />
  );
}
