"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { useBackDismiss } from "@/lib/nav/useBackDismiss";
import { useFocusTrap } from "@/lib/ui/useFocusTrap";

import { Button, IconButton } from "./Button";
import { useFieldState } from "./Field";
import { isPhone, placeBelow } from "./selectNav";
import { Sheet } from "./Sheet";

// The app's date field: a trigger styled like every other input plus the
// in-app calendar, replacing <input type="date"> (which opens the phone's own
// picker). Value is "YYYY-MM-DD", or "" for none. The calendar is portalled
// to <body> (fixed, --z-picker) so a card with overflow hidden cannot clip it.
// On phones it opens as a bottom sheet, which always fits the screen.

const CALENDAR_HEIGHT = 470;
const EDGE = 16;

type CalendarPos = { left: number; width: number; top?: number; bottom?: number };

function measureCalendar(trigger: HTMLElement): CalendarPos {
  const rect = trigger.getBoundingClientRect();
  const vw = window.innerWidth;
  const width = Math.min(368, vw - EDGE * 2);
  const left = Math.min(Math.max(rect.left, EDGE), vw - width - EDGE);
  const below = placeBelow(rect, window.innerHeight, CALENDAR_HEIGHT);
  if (!below) return { left, width, bottom: window.innerHeight - rect.top + 8 };
  // With too little room on both sides, cover the field rather than run off the screen.
  const lowest = window.innerHeight - CALENDAR_HEIGHT - 8;
  return { left, width, top: Math.max(8, Math.min(rect.bottom + 8, lowest)) };
}

export function parseDateValue(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return new Date(Number.NaN);
  return new Date(year, month - 1, day);
}

export function toDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function monthLabel(date: Date) {
  return date.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
}

export function calendarDays(viewDate: Date) {
  const firstOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
}

export function formatDateFieldValue(value: string) {
  if (!value) return "Select date";
  const date = parseDateValue(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
}

export function DatePicker({
  id,
  value,
  onChange,
  open: openProp,
  onOpenChange,
  clearable = true,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  // Optional: let a parent keep only one calendar open at a time.
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  // Off for required dates, so the field cannot be emptied.
  clearable?: boolean;
}) {
  const [openInner, setOpenInner] = useState(false);
  const open = openProp ?? openInner;
  const setOpen = (next: boolean) => (onOpenChange ? onOpenChange(next) : setOpenInner(next));
  // Latest setter for the listeners below without re-attaching them.
  const setOpenRef = useRef(setOpen);
  setOpenRef.current = setOpen;

  const selectedDate = value ? parseDateValue(value) : null;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<CalendarPos | null>(null);
  const [asSheet, setAsSheet] = useState(false);
  const fieldState = useFieldState();

  // Measure before paint so the calendar never flashes at the wrong spot, and
  // follow the field while the page or a modal scrolls.
  useLayoutEffect(() => {
    if (!open) return;
    const sheet = isPhone();
    setAsSheet(sheet);
    if (sheet) return;
    const place = (event?: Event) => {
      if (event && panelRef.current?.contains(event.target as Node)) return;
      if (triggerRef.current) setPos(measureCalendar(triggerRef.current));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);
  const [viewDate, setViewDate] = useState(
    selectedDate && !Number.isNaN(selectedDate.getTime()) ? selectedDate : new Date(),
  );

  // The sheet brings its own focus trap, Escape and back gesture.
  const floating = open && !asSheet;
  useFocusTrap(floating, panelRef);
  useBackDismiss(floating, () => setOpen(false));

  useEffect(() => {
    if (!floating) return;
    function handlePointer(event: MouseEvent | TouchEvent) {
      const target = event.target as Node;
      if (!containerRef.current) return;
      if (!containerRef.current.contains(target) && !panelRef.current?.contains(target)) {
        setOpenRef.current(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopPropagation(); // Only the calendar closes, not a sheet under it.
      setOpenRef.current(false);
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("touchstart", handlePointer);
    window.addEventListener("keydown", handleKey, true);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("touchstart", handlePointer);
      window.removeEventListener("keydown", handleKey, true);
    };
  }, [floating]);
  const todayValue = toDateValue(new Date());
  const selectedValue = selectedDate && !Number.isNaN(selectedDate.getTime()) ? toDateValue(selectedDate) : "";

  function changeMonth(offset: number) {
    setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  function selectDate(date: Date) {
    onChange(toDateValue(date));
    setViewDate(date);
    setOpen(false);
  }

  const calendar = (
    <>
      <div className="flex items-center justify-between pb-2">
        <p className="font-semibold" aria-live="polite">
          {monthLabel(viewDate)}
        </p>
        <div className="flex items-center gap-2">
          <IconButton label="Previous month" icon={ChevronLeft} onClick={() => changeMonth(-1)} />
          <IconButton label="Next month" icon={ChevronRight} onClick={() => changeMonth(1)} />
        </div>
      </div>

      <div className="grid grid-cols-7" aria-hidden="true">
        {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
          <div key={`${day}-${index}`} className="grid h-8 place-items-center text-xs font-medium text-ink-muted">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {calendarDays(viewDate).map((date) => {
          const dateValue = toDateValue(date);
          const isSelected = dateValue === selectedValue;
          const isToday = dateValue === todayValue;
          return (
            <button
              key={dateValue}
              type="button"
              aria-label={date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
              aria-pressed={isSelected}
              aria-current={isToday ? "date" : undefined}
              onClick={() => selectDate(date)}
              className={[
                "num grid min-h-11 place-items-center rounded-tile",
                isSelected ? "solid font-semibold" : "hover:bg-well",
                !isSelected && date.getMonth() !== viewDate.getMonth() ? "text-sm text-ink-muted" : "",
                !isSelected && isToday ? "border border-field-line font-semibold" : "",
              ].join(" ")}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-end gap-2.5">
        {clearable && (
          <Button
            variant="raised"
            size="sm"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
          >
            Clear
          </Button>
        )}
        <Button size="sm" onClick={() => selectDate(new Date())}>
          Today
        </Button>
      </div>
    </>
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        {...fieldState}
        onClick={() => setOpen(!open)}
        className="field-box flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 px-4 text-left text-base"
      >
        <span className={value ? "" : "text-ink-muted"}>{formatDateFieldValue(value)}</span>
        <CalendarDays aria-hidden className="size-5 shrink-0 text-ink-muted" strokeWidth={1.7} />
      </button>

      <Sheet open={open && asSheet} onClose={() => setOpen(false)} title="Choose date" layer="picker">
        {calendar}
      </Sheet>
      {floating && pos
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label="Choose date"
              tabIndex={-1}
              style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
              className="popover fixed z-(--z-picker) rounded-card p-3.5 outline-none"
            >
              {calendar}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
