"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Archive, ArchiveRestore, ChevronDown, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { IconTile } from "@/components/ui/Surface";
import { requestJson } from "@/lib/http/client";
import { confirmDialog } from "@/lib/ui/confirm";
import { notifyError } from "@/lib/ui/toast";

type ArchivedSite = { siteId: string; name: string; location: string };

export function ArchivedSites({ sites }: { sites: ArchivedSite[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  if (sites.length === 0) return null;

  async function restore(siteId: string) {
    setBusyId(siteId);
    const res = await requestJson(`/api/sites/${siteId}/restore`, { method: "POST" });
    setBusyId(null);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success("Site restored");
    router.refresh();
  }

  async function purge(site: ArchivedSite) {
    const ok = await confirmDialog({
      title: "Delete permanently?",
      message: `"${site.name}" and all its data will be removed from the app. This cannot be undone.`,
      confirmLabel: "Delete permanently",
      cancelLabel: "Cancel",
      tone: "danger",
    });
    if (!ok) return;
    setBusyId(site.siteId);
    const res = await requestJson(`/api/sites/${site.siteId}?permanent=true`, { method: "DELETE" });
    setBusyId(null);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success("Site deleted");
    router.refresh();
  }

  return (
    <section className="grid gap-2.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="pressable raised-sm flex min-h-16 w-full items-center gap-3 rounded-card px-3.5 py-2.5 text-left"
      >
        <IconTile icon={Archive} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-tight">Archived Sites</span>
          <span className="mt-1 block text-sm text-ink-muted">View and manage archived projects</span>
        </span>
        <span className="num text-lg font-semibold">{sites.length}</span>
        <ChevronDown
          className={`size-5 shrink-0 text-ink-muted transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open && (
        <ul className="grid gap-2.5">
          {sites.map((s) => (
            <li key={s.siteId} className="raised-sm grid gap-3 rounded-card p-3.5">
              <div className="min-w-0">
                <p className="font-semibold leading-tight [overflow-wrap:anywhere]">{s.name}</p>
                <p className="mt-1 text-sm text-ink-muted">{s.location}</p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button
                  variant="raised"
                  size="sm"
                  icon={ArchiveRestore}
                  disabled={busyId === s.siteId}
                  onClick={() => void restore(s.siteId)}
                >
                  Restore
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={Trash2}
                  disabled={busyId === s.siteId}
                  onClick={() => void purge(s)}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
