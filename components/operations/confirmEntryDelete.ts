import { confirmDialog } from "@/lib/ui/confirm";

export const confirmEntryDelete = () =>
  confirmDialog({
    title: "Delete this entry?",
    message: "It is removed from the site and its totals. This cannot be undone.",
    confirmLabel: "Delete",
    cancelLabel: "Cancel",
    tone: "danger",
  });
