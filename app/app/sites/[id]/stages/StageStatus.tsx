"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { StatusTag, type StatusTone } from "@/components/ui/StatusTag";
import { offerSiteCompleted, saveStageFinished, saveStageList } from "@/lib/client/stages";
import type { ListedStage } from "@/lib/stages/progress";
import { toDateValue } from "@/lib/ui/localDate";
import { notifyError } from "@/lib/ui/toast";
import { useLocalToday } from "@/lib/ui/useLocalToday";

import { stageState, type StageStateKind } from "./stageView";

const TONE: Record<StageStateKind, StatusTone> = { finished: "done", working: "active", quiet: "pending", waiting: "pending" };

const LINE = "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-card pb-2.5";

/** Where a stage on the list stands, and the one tap that changes it. */
export function StageStatus({ siteId, item, siteLast }: { siteId: string; item: ListedStage; siteLast: string | null }) {
  const router = useRouter();
  const today = useLocalToday();
  const [saving, setSaving] = useState(false);
  const { text, kind } = stageState(item, siteLast, today);
  const finished = kind === "finished";

  async function change() {
    setSaving(true);
    // A quiet stage ended when it was last worked on, not on the day someone says so.
    const finishedOn = finished ? null : kind === "quiet" ? item.lastDate : toDateValue(new Date());
    const res = await saveStageFinished(siteId, { stage: item.stage, finishedOn });
    setSaving(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    if (res.data.queued) {
      toast.success("Saved on this phone. It sends when you have signal");
      return;
    }
    toast.success(finished ? `${item.stage} is open again` : `${item.stage} is finished`);
    if (res.data.offerCompleted) await offerSiteCompleted(siteId);
    router.refresh();
  }

  const action = finished ? "Open again" : kind === "quiet" ? "Yes" : "Mark finished";
  return (
    <div className={LINE}>
      <StatusTag tone={TONE[kind]}>{text}</StatusTag>
      <Button variant="link" loading={saving} aria-label={`${kind === "quiet" ? "Yes, finished" : action}: ${item.stage}`} onClick={() => void change()}>
        {action}
      </Button>
    </div>
  );
}

/** For a stage with entries that the list leaves out. */
export function AddToList({ siteId, stage, listed }: { siteId: string; stage: string; listed: ListedStage[] }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function add() {
    setSaving(true);
    const res = await saveStageList(siteId, [...listed, { stage, finishedOn: null }].map(({ stage, finishedOn }) => ({ stage, finishedOn })));
    setSaving(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success(`${stage} is on the list`);
    router.refresh();
  }

  return (
    <div className={LINE}>
      <StatusTag tone="pending">Not on the list</StatusTag>
      <Button variant="link" loading={saving} aria-label={`Add: ${stage}`} onClick={() => void add()}>
        Add
      </Button>
    </div>
  );
}
