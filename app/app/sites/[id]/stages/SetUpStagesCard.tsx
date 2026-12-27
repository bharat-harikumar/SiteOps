"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import { SectionHeading } from "@/components/ui/page-primitives";
import { saveStageList } from "@/lib/client/stages";
import { notifyError } from "@/lib/ui/toast";

/** Asks an admin to settle a site's stages, once. */
export function SetUpStagesCard({ siteId, onChoose, onLater }: { siteId: string; onChoose: () => void; onLater: () => void }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function settleWithout() {
    setSaving(true);
    const res = await saveStageList(siteId, [], true);
    setSaving(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success("Saved. This site shows its status");
    router.refresh();
  }

  return (
    <Card className="mb-card grid gap-3.25">
      <SectionHeading>How far is this job?</SectionHeading>
      <p className="text-ink-muted">Choose its work stages once. The app then shows how much is finished.</p>
      <div className="flex flex-wrap gap-3 [&>*]:flex-auto">
        <Button onClick={onChoose}>Choose the stages</Button>
        <Button variant="raised" loading={saving} onClick={() => void settleWithout()}>
          This job has no stages
        </Button>
        <Button variant="link" onClick={onLater}>
          Later
        </Button>
      </div>
    </Card>
  );
}
