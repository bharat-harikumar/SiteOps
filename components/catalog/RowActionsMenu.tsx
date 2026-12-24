"use client";

import { MoreHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { IconButton } from "@/components/ui/Button";

import { shouldOpenUp } from "./menuPlacement";

export type RowAction = {
  label: string;
  onSelect: () => void;
  /** Optional leading icon. */
  icon?: LucideIcon;
  /** Text colour class for the label, e.g. "text-danger". */
  tone?: string;
  disabled?: boolean;
};

/**
 * "⋯" overflow menu for catalog rows. Opens an icon-led popover, closes on
 * outside click and Escape. Shared by every catalog manager so the row actions
 * (and their look) can't drift between lists.
 */
export function RowActionsMenu({ actions, label = "Row actions" }: { actions: RowAction[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // Focus goes back to the trigger on Escape or a pick, so a dialog an action
  // opens can hand focus back to "⋯" when it closes.
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <IconButton
        ref={triggerRef}
        bare
        icon={MoreHorizontal}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          const rect = triggerRef.current?.getBoundingClientRect();
          if (!open && rect) {
            // ~44px per item + padding; flip up near the bottom nav.
            setOpenUp(
              shouldOpenUp({
                triggerTop: rect.top,
                triggerBottom: rect.bottom,
                viewportHeight: window.innerHeight,
                menuHeight: actions.length * 44 + 12,
              }),
            );
          }
          setOpen((v) => !v);
        }}
      />

      {open ? (
        <div
          role="menu"
          className={`popover absolute right-0 z-(--z-dropdown) min-w-52 rounded-row p-1.5 ${openUp ? "bottom-full mb-2" : "top-full mt-2"}`}
        >
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                disabled={action.disabled}
                onClick={() => {
                  triggerRef.current?.focus();
                  setOpen(false);
                  action.onSelect();
                }}
                className={`flex min-h-11 w-full items-center gap-3 rounded-field px-3 text-left text-sm font-semibold enabled:hover:bg-accent-soft disabled:opacity-45 ${action.tone ?? "text-ink"}`}
              >
                {Icon ? <Icon className="size-4.5 shrink-0" strokeWidth={1.7} aria-hidden /> : null}
                {action.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
