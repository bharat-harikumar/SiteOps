import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { PageHeading, PageStack } from "@/components/ui/page-primitives";
import { can } from "@/lib/auth/capabilities";
import { safeGetSessionFromHeaders } from "@/lib/auth/session";
import { listSupervisors, type SupervisorOption } from "@/lib/users/listSupervisors";

import { SitesNewPageClient } from "./SitesNewPageClient";

export const dynamic = "force-dynamic";

export default async function SitesNewPage() {
  const session = await safeGetSessionFromHeaders(await headers());
  if (!session) redirect("/auth/sign-in");
  if (!can(session.user.role, "site:create")) {
    redirect("/app/dashboard");
  }

  const supervisors: SupervisorOption[] = await listSupervisors();

  return (
    <PageStack className="mx-auto max-w-xl">
      <PageHeading title="Create Site" subtitle="Provide site basics. You can fine-tune budget and phase later." />
      <SitesNewPageClient
        role={session.user.role as "Admin" | "Supervisor"}
        supervisors={supervisors}
      />
    </PageStack>
  );
}
