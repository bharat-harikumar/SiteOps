"use client";

import { Trash2 } from 'lucide-react';
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { refreshHome } from "@/lib/client/home";
import { requestJson } from "@/lib/http/client";
import { notifyError } from "@/lib/ui/toast";

const PHRASE = "I am Sure";

export function DangerZone() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  function close() {
    setOpen(false);
    setText("");
  }

  async function purge() {
    if (busy || text !== PHRASE) return;
    setBusy(true);
    const res = await requestJson("/api/admin/purge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirm: PHRASE }),
    });
    setBusy(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success("All data deleted");
    setOpen(false);
    setText("");
    void refreshHome();
    router.refresh();
  }

  return (
    <section className="raised grid gap-card rounded-card p-card">
      <div>
        <h2 className="text-lg font-medium leading-tight tracking-tight text-danger">Delete everything</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Removes every site and all entries for the whole company. Accounts stay. This cannot be undone.
        </p>
      </div>
      <Button variant="danger" icon={Trash2} onClick={() => setOpen(true)}>
        Delete everything
      </Button>

      <Sheet
        open={open}
        onClose={close}
        role="alertdialog"
        title="Delete everything?"
        description="This removes every site and all entries for the whole company."
        footer={
          <>
            <Button variant="raised" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form="purge-form" variant="danger" loading={busy} disabled={text !== PHRASE}>
              Delete everything
            </Button>
          </>
        }
      >
        <form
          id="purge-form"
          onSubmit={(event) => {
            event.preventDefault();
            void purge();
          }}
        >
          <Field id="purge-phrase" label={`Type "${PHRASE}" to confirm`}>
            <TextInput id="purge-phrase" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
          </Field>
        </form>
      </Sheet>
    </section>
  );
}
