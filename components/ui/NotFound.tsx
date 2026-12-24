import { ButtonLink } from "./ButtonLink";
import { EmptyState } from "./page-primitives";

/** For a link to something that is gone, or that this person may not open. */
export function NotFound() {
  return (
    <div className="mx-auto w-full max-w-lg">
      <EmptyState
        title={<span role="heading" aria-level={1}>Page not found</span>}
        hint="It may have been removed, or your account can't open it"
        action={<ButtonLink href="/app/dashboard">Go to Home</ButtonLink>}
      />
    </div>
  );
}
