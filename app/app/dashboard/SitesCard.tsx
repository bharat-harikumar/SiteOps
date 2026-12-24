'use client';

import { Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button, IconButton } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { TextInput } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState } from '@/components/ui/page-primitives';

import { SiteRow, type SiteRowData } from './SiteRow';

const FILTERS = [
  { value: 'All', label: 'All' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Blocked', label: 'Blocked' },
  { value: 'Completed', label: 'Completed' },
] as const;
type Filter = (typeof FILTERS)[number]['value'];

const COLLAPSED_COUNT = 5;

export function SitesCard({ sites, canCreate }: { sites: SiteRowData[]; canCreate: boolean }) {
  const [filter, setFilter] = useState<Filter>('All');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sites.filter((s) => {
      if (filter !== 'All' && s.status !== filter) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.location.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sites, filter, query]);

  const visible = expanded ? filtered : filtered.slice(0, COLLAPSED_COUNT);

  return (
    <section className="grid gap-3">
      <div className="flex items-center gap-2.5">
        <h2 className="text-xl font-semibold tracking-tight">Sites</h2>
        <span className="num flex-1 text-sm text-ink-muted">{sites.length} active</span>
        {canCreate && sites.length > 0 && (
          <ButtonLink href="/app/sites/new" variant="raised" size="sm" icon={Plus}>
            Add site
          </ButtonLink>
        )}
        <IconButton
          label={searchOpen ? 'Close search' : 'Search sites'}
          icon={searchOpen ? X : Search}
          aria-expanded={searchOpen}
          onClick={() => {
            setSearchOpen((v) => !v);
            if (searchOpen) setQuery('');
          }}
        />
      </div>

      {searchOpen && (
        <TextInput
          autoFocus
          type="search"
          enterKeyHint="search"
          aria-label="Search sites"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or location…"
        />
      )}

      <Segmented
        label="Show sites"
        value={filter}
        options={FILTERS}
        onChange={(next) => {
          setFilter(next);
          setExpanded(false);
        }}
      />

      {visible.length === 0 ? (
        sites.length === 0 ? (
          <EmptyState
            title="No active sites yet"
            hint={canCreate ? undefined : 'Your admin will add you to a site.'}
            action={
              canCreate && (
                <ButtonLink href="/app/sites/new" icon={Plus}>
                  Add your first site
                </ButtonLink>
              )
            }
          />
        ) : (
          <EmptyState title="No sites match your filters" />
        )
      ) : (
        <ul className="grid gap-2.5">
          {visible.map((site) => (
            <li key={site.id}>
              <SiteRow site={site} />
            </li>
          ))}
        </ul>
      )}

      {filtered.length > COLLAPSED_COUNT && (
        <Button variant="raised" size="sm" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Show less' : `Show all ${filtered.length} sites`}
        </Button>
      )}
    </section>
  );
}
