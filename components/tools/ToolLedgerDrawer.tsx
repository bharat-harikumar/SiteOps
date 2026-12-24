"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToolMovements, useToolMutations } from "@/lib/client/tools";
import { confirmDialog } from "@/lib/ui/confirm";
import { notifyError } from "@/lib/ui/toast";
import type { MovementKind } from "@/lib/tools/types";
import { ToolHistory } from "./ToolHistory";

export function ToolLedgerDrawer({
  toolId,
  toolName,
  onClose,
  siteName,
  allowClear = true,
}: {
  toolId: string | null;
  toolName: string;
  onClose: () => void;
  siteName: (id: string) => string;
  allowClear?: boolean;
}) {
  const [offset, setOffset] = useState(0);
  const [clearing, setClearing] = useState(false);
  const { data: result, isLoading, mutate } = useToolMovements(toolId, offset);
  const { clearMovements } = useToolMutations();
  useEffect(() => {
    setOffset(0);
  }, [toolId]);
  const location = (id: string) => ({
    label:
      id === "WAREHOUSE"
        ? "Godown"
        : id === "EXTERNAL"
          ? "Supplier or outside"
          : siteName(id),
    href: null,
  });
  const movements = result?.ok
    ? result.data.movements.map((m) => ({
        movementId: m.movementId,
        toolName,
        kind: m.kind as MovementKind,
        quantity: m.quantity,
        from: location(m.fromLocation),
        to: location(m.toLocation),
        actorName: m.actorName ?? "Team member",
        createdAt: m.createdAt,
        note: m.note,
      }))
    : [];
  async function clear() {
    if (!toolId || clearing) return;
    const confirmed = await confirmDialog({
      title: "Clear movement history?",
      message: `Permanently clear the recorded movement history for ${toolName}?`,
      confirmLabel: "Clear history",
      cancelLabel: "Cancel",
      tone: "danger",
    });
    if (!confirmed) return;
    setClearing(true);
    try {
      const res = await clearMovements(toolId);
      if (!res.ok) {
        notifyError(res);
        return;
      }
      toast.success("Movement history cleared.");
      setOffset(0);
    } finally {
      setClearing(false);
    }
  }
  return (
    <Sheet open={toolId !== null} onClose={onClose} title={toolName} description="Movement history" closeLabel="Close history">
      <ToolHistory
        movements={movements}
        loading={isLoading && !result}
        error={Boolean(result && !result.ok)}
        onRetry={() => void mutate()}
        offset={offset}
        onPage={setOffset}
      />
      {allowClear && movements.length > 0 && (
        <Button variant="link" className="mt-4 text-danger" loading={clearing} onClick={() => void clear()}>
          Clear history
        </Button>
      )}
    </Sheet>
  );
}
