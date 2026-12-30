"use client";

import { CloudOff } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";

import { Button } from "@/components/ui/Button";
import { refreshHome } from "@/lib/client/home";
import { OUTBOX_STATE, type OutboxState } from "@/lib/pwa/outbox";
import { dismissNotice, sendWaiting } from "@/lib/pwa/outboxClient";
import { toastSuccess } from "@/lib/ui/toast";

const entries = (count: number) => `${count} ${count === 1 ? "entry" : "entries"}`;

/**
 * Keeps entries saved without signal moving, and says where they are. iPhones
 * have no background sync, so each time the app opens, comes back to the front
 * or gets signal, the worker is asked to send.
 */
export function SyncStatus() {
  const [waiting, setWaiting] = useState(0);
  const { mutate } = useSWRConfig();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const onMessage = (event: MessageEvent<OutboxState | { type?: string }>) => {
      if (event.data?.type !== OUTBOX_STATE) return;
      const state = event.data as OutboxState;
      setWaiting(state.waiting);
      if (state.sent > 0) {
        toastSuccess(`${entries(state.sent)} sent`);
        void mutate(() => true); // Totals and lists on screen now include them.
        void refreshHome();
      }
      for (const notice of state.notices) {
        // Stays until dismissed: one that fades would let the loss go unnoticed.
        toast.error(notice.message, {
          id: notice.id,
          duration: Infinity,
          closeButton: true,
          onDismiss: () => void dismissNotice(notice.id),
        });
      }
    };
    const send = () => {
      if (document.visibilityState === "visible") void sendWaiting();
    };

    navigator.serviceWorker.addEventListener("message", onMessage);
    window.addEventListener("online", send);
    document.addEventListener("visibilitychange", send);
    void navigator.serviceWorker.ready.then(send);
    return () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
      window.removeEventListener("online", send);
      document.removeEventListener("visibilitychange", send);
    };
  }, [mutate]);

  if (waiting === 0) return null;
  return (
    <aside aria-label="Waiting to send" className="above-dock pointer-events-none fixed z-(--z-sticky) flex justify-center lg:justify-end">
      <Button size="sm" variant="raised" icon={CloudOff} className="pointer-events-auto" onClick={() => void sendWaiting()}>
        {waiting} waiting to send
      </Button>
    </aside>
  );
}
