"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CatalogAddModal } from "@/components/catalog/CatalogAddModal";
import { useCatalogCreate } from "@/components/catalog/useCatalogCreate";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Sheet } from "@/components/ui/Sheet";
import { pickCategoryIdByName, type CategoryRowLike } from "@/lib/catalog/selectors";
import { saveStageList } from "@/lib/client/stages";
import { useApiResult } from "@/lib/http/useApiQuery";
import { countStages, isCatchAll, progressOf, suggestStages, type SiteStages } from "@/lib/stages/progress";
import { confirmDialog } from "@/lib/ui/confirm";
import { toDateValue } from "@/lib/ui/localDate";
import { notifyError } from "@/lib/ui/toast";

import { lastDay } from "./stageView";

type Props = { siteId: string; stages: SiteStages };

/** Tick the work stages this job goes through. */
export function ChooseStagesSheet({ open, onClose, ...props }: Props & { open: boolean; onClose: () => void }) {
  const formId = useId();
  const [saving, setSaving] = useState(false);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Choose the stages"
      description="Tick the work stages this job has, also the ones still to come."
      footer={
        <>
          <Button variant="raised" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <StagesForm {...props} id={formId} onSaving={setSaving} onSaved={onClose} />
    </Sheet>
  );
}

// Mounted only while the sheet is open, so it always starts from what is saved.
function StagesForm({
  siteId,
  stages: { listed, choices, lastDate },
  id,
  onSaving,
  onSaved,
}: Props & { id: string; onSaving: (saving: boolean) => void; onSaved: () => void }) {
  const router = useRouter();
  const [today] = useState(() => toDateValue(new Date()));
  const isFirst = listed.length === 0;
  const [rows, setRows] = useState(() => {
    if (isFirst) return suggestStages(choices, lastDate, today);
    const saved = new Map(listed.map((item) => [item.stage, item]));
    return choices.map(({ stage }) => ({ stage, on: saved.has(stage), finishedOn: saved.get(stage)?.finishedOn ?? null }));
  });
  const [adding, setAdding] = useState(false);
  const lastOf = new Map(choices.map((choice) => [choice.stage, choice.lastDate]));

  const { data: categories } = useApiResult<CategoryRowLike[]>("/api/forms/categories");
  const categoryId = (categories?.ok && pickCategoryIdByName(categories.data, "Work Stage")) || "";
  const create = useCatalogCreate({
    parentCategoryId: categoryId,
    siteId,
    onCreated: ({ name }) => {
      if (isCatchAll(name)) return;
      // The catalog answers with the one it has when the name exists already.
      setRows((all) => [...all.filter((row) => row.stage !== name), { stage: name, on: true, finishedOn: null }]);
    },
  });

  const change = (stage: string, next: { on?: boolean; finishedOn?: string | null }) =>
    setRows((all) => all.map((row) => (row.stage === stage ? { ...row, ...next } : row)));

  async function mayGoOn(chosen: typeof rows): Promise<boolean> {
    if (isFirst) {
      const count = countStages(chosen);
      // A list of only what was started so far would pass for the whole job.
      return confirmDialog({
        title: "Is any work still to come that is not on this list?",
        message: `${count.finished} of ${count.total} finished. This site will show ${progressOf("In Progress", count)}%.`,
        confirmLabel: "No, this is everything",
        cancelLabel: "Yes, add it",
      });
    }
    const forgotten = rows.filter((row) => !row.on && row.finishedOn).map((row) => row.stage);
    if (forgotten.length === 0) return true;
    return confirmDialog({
      title: `Take ${forgotten.join(", ")} off the list?`,
      message: "That it was finished is forgotten. Its entries and costs stay.",
      confirmLabel: "Take off",
      tone: "danger",
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const chosen = rows.filter((row) => row.on);
    if (isFirst && chosen.length === 0) {
      toast.error("Tick at least one stage");
      return;
    }
    if (!(await mayGoOn(chosen))) return;
    onSaving(true);
    const res = await saveStageList(siteId, chosen.map(({ stage, finishedOn }) => ({ stage, finishedOn })));
    onSaving(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success("Stages saved");
    onSaved();
    router.refresh();
  }

  return (
    <form id={id} onSubmit={save} noValidate>
      {isFirst && (
        <p className="flex justify-between gap-3 pb-1 text-sm text-ink-muted" aria-hidden="true">
          <span>Stage</span>
          <span>Finished?</span>
        </p>
      )}
      <ul className="divide-y divide-line">
        {rows.map(({ stage, on, finishedOn }) => {
          const last = lastOf.get(stage);
          return (
            <li key={stage} className="flex items-center gap-3">
              <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2">
                <Checkbox checked={on} onChange={(event) => change(stage, { on: event.target.checked })} />
                <span className="min-w-0">
                  <span className="block font-semibold leading-tight [overflow-wrap:anywhere]">{stage}</span>
                  <span className="block text-sm text-ink-muted">{last ? `Last ${lastDay(last, today)}` : "Not used yet"}</span>
                </span>
              </label>
              {isFirst && on && (
                <label className="grid size-11 shrink-0 cursor-pointer place-items-center">
                  <Checkbox
                    aria-label={`${stage} is finished`}
                    checked={finishedOn !== null}
                    onChange={(event) => change(stage, { finishedOn: event.target.checked ? (last ?? today) : null })}
                  />
                </label>
              )}
            </li>
          );
        })}
      </ul>
      <Button variant="link" icon={Plus} disabled={!categoryId} onClick={() => setAdding(true)}>
        Add a stage
      </Button>
      <CatalogAddModal open={adding} onClose={() => setAdding(false)} noun="Work stage" {...create} />
    </form>
  );
}
