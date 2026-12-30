'use client';

import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { TextInput } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState } from '@/components/ui/page-primitives';

import { listedSites } from './homeView';
import { SiteRow, type SiteRowData } from './SiteRow';

const FILTERS = [
  { value: 'All', label: 'All' },
  { value: 'In Progress', label: 'In progress' },
  { value: 'Blocked', label: 'Blocked' },
  { value: 'Completed', label: 'Completed' },
] as const;
type Filter = (typeof FILTERS)[number]['value'];

const COLLAPSED_COUNT = 5;

export function SitesList({
  sites,
  latestId,
  canCreate,
}: {
  sites: SiteRowData[];
  /** The site on the pass above, not repeated in the full list. */
  latestId?: string;
  canCreate: boolean;
}) {
  const [filter, setFilter] = useState<Filter>('All');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sites.filter((s) => {
      if (filter !== 'All' && s.status !== filter) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.location.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sites, filter, query]);

  // A search looks through every site, not only the few on show.
  const rows = listedSites(filtered, latestId, filter !== 'All' || Boolean(query.trim()));
  const visible = expanded || query.trim() ? rows : rows.slice(0, COLLAPSED_COUNT);

  return (
    <section className="grid gap-card" aria-label="All sites">
      <Segmented
        label="Show sites"
        value={filter}
        options={FILTERS}
        onChange={setFilter}
      />

      {sites.length > 0 && (
        <TextInput
          type="search"
          enterKeyHint="search"
          aria-label="Search sites"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or place"
        />
      )}

      {filtered.length === 0 ? (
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
          <EmptyState title={query ? 'No site matches that' : 'No sites here'} hint={query ? 'Check the spelling, or clear the search' : 'Try another tab above'} />
        )
      ) : (
        <ul className="grid gap-row">
          {visible.map((site) => (
            <li key={site.id}>
              <SiteRow site={site} />
            </li>
          ))}
        </ul>
      )}

      {!query.trim() && rows.length > COLLAPSED_COUNT && (
        <Button
          variant="link"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Show less' : `Show all ${filtered.length} sites`}
        </Button>
      )}
    </section>
  );
}
