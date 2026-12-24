import { confirmDialog } from "@/lib/ui/confirm";

import { countWaiting } from "./outboxClient";

/** Asks first when entries still wait on this phone. True when signing out may go on. */
export async function confirmSignOut(): Promise<boolean> {
  const waiting = await countWaiting();
  if (waiting === 0) return true;
  return confirmDialog({
    title: "Sign out with entries waiting?",
    message: `${waiting === 1 ? "1 entry is" : `${waiting} entries are`} saved on this phone and not sent yet. They stay here, and are sent when you sign in again on this phone.`,
    confirmLabel: "Sign out",
    cancelLabel: "Stay signed in",
  });
}
