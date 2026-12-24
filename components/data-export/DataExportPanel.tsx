'use client';

import { Download, ListChecks } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Field, TextInput } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { Card } from '@/components/ui/Surface';
import { TABLE_KEYS } from '@/lib/export/tableRegistry';
import { toDateValue } from '@/lib/ui/localDate';

// snake_case table key -> a label for people.
function friendly(key: string): string {
  const words = key.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

async function downloadOne(url: string, fallbackName: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Export failed (${res.status})`); // logged only; the toast uses plain words
  const blob = await res.blob();
  const name =
    res.headers.get('content-disposition')?.match(/filename="(.+?)"/)?.[1] ?? fallbackName;
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
  URL.revokeObjectURL(href);
}

const today = () => toDateValue(new Date());

export function DataExportPanel() {
  const [fullBusy, setFullBusy] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [csvBusy, setCsvBusy] = useState(false);

  const filtered = TABLE_KEYS.filter(
    (k) => k.includes(query.toLowerCase()) || friendly(k).toLowerCase().includes(query.toLowerCase()),
  );

  const toggle = (key: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const allFilteredSelected = filtered.length > 0 && filtered.every((k) => selected.has(k));
  const toggleAllFiltered = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) filtered.forEach((k) => next.delete(k));
      else filtered.forEach((k) => next.add(k));
      return next;
    });

  const exportFull = async () => {
    if (fullBusy) return;
    setFullBusy(true);
    try {
      await downloadOne('/api/admin/export', `siteops-backup-${today()}.json`);
      toast.success('Backup download started');
    } catch (e) {
      console.error(e);
      toast.error('Could not download the backup. Try again.');
    } finally {
      setFullBusy(false);
    }
  };

  const exportSelected = async () => {
    if (csvBusy || selected.size === 0) return;
    setCsvBusy(true);
    const keys = TABLE_KEYS.filter((k) => selected.has(k)); // keep registry order
    let done = 0;
    try {
      for (const key of keys) {
        // Sequential so the browser doesn't block a burst of downloads.
        await downloadOne(`/api/admin/export/${key}`, `siteops-${key}-${today()}.csv`);
        done += 1;
        if (keys.length > 1) await new Promise((r) => setTimeout(r, 250));
      }
      toast.success(`Downloaded ${done} ${done === 1 ? 'table' : 'tables'}`);
    } catch (e) {
      console.error(e);
      toast.error(`Could not download every table. ${done} of ${keys.length} done. Try again.`);
    } finally {
      setCsvBusy(false);
    }
  };

  const chosen = selected.size === 1 ? '1 table' : `${selected.size} tables`;

  return (
    <div className="cols cols-even">
      <div>
        <Card className="grid gap-card">
          <div>
            <h2 className="text-lg font-medium leading-tight tracking-tight">Full backup</h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              One file with all {TABLE_KEYS.length} tables, including people&apos;s contact details. Keep it somewhere safe.
              Download one often: it is your protection against losing data.
            </p>
          </div>
          <Button icon={Download} loading={fullBusy} onClick={() => void exportFull()}>
            Download full backup
          </Button>
        </Card>
      </div>

      <div>
        <Card className="grid gap-card">
          <div>
            <h2 className="text-lg font-medium leading-tight tracking-tight">Spreadsheets</h2>
            <p className="mt-1.5 text-sm text-ink-muted">Choose tables. Each one downloads as its own spreadsheet file (CSV).</p>
          </div>
          <Button variant="raised" icon={ListChecks} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            {selected.size ? `${chosen} chosen` : 'Choose tables'}
          </Button>
          <Button icon={Download} loading={csvBusy} disabled={selected.size === 0} onClick={() => void exportSelected()}>
            {selected.size ? `Download ${chosen}` : 'Download spreadsheets'}
          </Button>
        </Card>
      </div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Choose tables"
        footer={
          <>
            <Button variant="raised" disabled={selected.size === 0} onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button onClick={() => setOpen(false)}>Done</Button>
          </>
        }
      >
        <Field id="table-search" label="Search tables">
          <TextInput id="table-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </Field>
        <div className="mt-2">
          <Button variant="link" size="sm" disabled={filtered.length === 0} onClick={toggleAllFiltered}>
            {allFilteredSelected ? 'Clear these' : `Choose all ${filtered.length}`}
          </Button>
        </div>
        {filtered.length === 0 ? (
          <p className="py-4 text-center text-sm text-ink-muted">No table matches</p>
        ) : (
          <ul>
            {filtered.map((key) => (
              <li key={key} className="border-b border-line last:border-0">
                <label className="flex min-h-12.5 items-center gap-3">
                  <Checkbox checked={selected.has(key)} onChange={() => toggle(key)} />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{friendly(key)}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </div>
  );
}
