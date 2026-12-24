"use client";

import { DatePicker } from "@/components/ui/DatePicker";

// A labelled date filter. `openId` / `setOpenId` keep only one calendar open
// across the filter panel.
export function DateFilterField({
  id,
  label,
  value,
  onChange,
  openId,
  setOpenId,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  openId: string | null;
  setOpenId: (value: string | null) => void;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink-muted">
        {label}
      </label>
      <DatePicker
        id={id}
        value={value}
        onChange={onChange}
        open={openId === id}
        onOpenChange={(next) => setOpenId(next ? id : null)}
      />
    </div>
  );
}
