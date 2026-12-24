"use client";

import { X } from "lucide-react";
import { Fragment, useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

import { useBackDismiss } from "@/lib/nav/useBackDismiss";
import { lockBodyScroll } from "@/lib/ui/scrollLock";
import { useFocusTrap } from "@/lib/ui/useFocusTrap";
import { usePresence } from "@/lib/ui/usePresence";

import { IconButton } from "./Button";

const EXIT_MS = 140;
const LAYERS = { overlay: "z-(--z-overlay)", modal: "z-(--z-modal)", picker: "z-(--z-picker)", confirm: "z-(--z-confirm)" };

// Open sheets, top one last, so Escape closes only that one.
const open_: object[] = [];

/**
 * Every overlay in the app: a bottom sheet on phones (a dialog from 640px), a
 * centred dialog, a side drawer or a full screen. Handles focus, Escape, the
 * back gesture, a tap outside, and holding the page still behind it.
 *
 * Mount it always and switch `open`; it keeps its last content while it leaves.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  closeLabel = "Close",
  placement = "bottom",
  layer = "overlay",
  role = "dialog",
  navigatingRef,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  closeLabel?: string;
  placement?: "bottom" | "center" | "side" | "full";
  layer?: keyof typeof LAYERS;
  role?: "dialog" | "alertdialog";
  /** Set it to true just before a link inside navigates; see useBackDismiss. */
  navigatingRef?: RefObject<boolean>;
  /** Stays visible under the scrolling content, above the keyboard. */
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const id = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const { mounted, state } = usePresence(open, EXIT_MS);

  useBackDismiss(open, onClose, { navigatingRef });
  useFocusTrap(open, panelRef);

  useEffect(() => {
    if (!open) return;
    return lockBodyScroll();
  }, [open]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const token = {};
    open_.push(token);
    const onKeyDown = (event: KeyboardEvent) => {
      // A picker inside handles its own Escape first and marks it handled.
      if (event.key !== "Escape" || event.defaultPrevented || open_.at(-1) !== token) return;
      onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      open_.splice(open_.indexOf(token), 1);
    };
  }, [open]);

  // Callers clear their data as they close; keep showing the last of it.
  const content = { title, description, footer, children };
  const last = useRef(content);
  if (open) last.current = content;

  // Each opening starts afresh, even one that interrupts the closing animation:
  // a form inside must not bring back what was just cancelled.
  const opening = useRef({ count: 0, wasOpen: false });
  if (open && !opening.current.wasOpen) opening.current.count += 1;
  opening.current.wasOpen = open;

  if (!mounted) return null;
  const shown = last.current;

  return createPortal(
    <div
      className={`sheet ${LAYERS[layer]}`}
      data-placement={placement}
      data-state={state}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={shown.description ? `${id}-description` : undefined}
        tabIndex={-1}
        className="sheet-panel"
      >
        <header className="flex items-start gap-3 px-5 pb-3 pt-4">
          <div className="min-w-0 flex-1 pt-2">
            <h2 id={`${id}-title`} className="text-xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">
              {shown.title}
            </h2>
            {shown.description && (
              <p id={`${id}-description`} className="mt-1.5 text-sm text-ink-muted [overflow-wrap:anywhere]">
                {shown.description}
              </p>
            )}
          </div>
          <IconButton label={closeLabel} icon={X} onClick={onClose} />
        </header>
        {shown.children && (
          <div
            className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 ${shown.footer ? "pb-4" : "pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"}`}
          >
            <Fragment key={opening.current.count}>{shown.children}</Fragment>
          </div>
        )}
        {shown.footer && (
          <footer className="flex flex-col-reverse gap-2.5 border-t border-line px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4 sm:flex-row sm:justify-end">
            {shown.footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
