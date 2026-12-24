import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Surface";

import { AuthFrame } from "../AuthFrame";

// SiteOps is closed / invite-only: self-signup is disabled. Admins provision
// every account; users only log in. The page stays for anyone with an old link.
export default function SignUpPage() {
  return (
    <AuthFrame title="Ask your admin" intro="SiteOps accounts are made by an admin. Ask yours to add you.">
      <Card>
        <ButtonLink href="/auth/sign-in" variant="raised" className="w-full">
          Back to sign in
        </ButtonLink>
      </Card>
    </AuthFrame>
  );
}
