'use client';

import { History, Search } from 'lucide-react';
import type { RefObject } from 'react';

import { SearchHitRow } from '@/components/search/SearchHitRow';
import type { SearchHit, SearchSource } from '@/components/search/useGlobalSearch';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState, ErrorNotice, SectionHeading, Skeleton } from '@/components/ui/page-primitives';

type Filter = SearchSource | 'all';

const SOURCE_FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'labour', label: 'Labour' },
  { value: 'material', label: 'Material' },
  { value: 'machinery', label: 'Machinery' },
  { value: 'expense', label: 'Expense' },
];

function SkeletonRows() {
  return (
    <div role="status" aria-busy="true" aria-label="Searching" className="grid gap-row">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-17" />
      ))}
    </div>
  );
}

export function SuggestBody(props: {
  query: string;
  canSearch: boolean;
  suggestions: SearchHit[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  activeIndex: number;
  recents: string[];
  onSelect: (hit: SearchHit) => void;
  onPickRecent: (term: string) => void;
  onSeeAll: () => void;
}) {
  const { query, canSearch, suggestions, loading, failed, onRetry, activeIndex, recents, onSelect, onPickRecent, onSeeAll } = props;

  if (!canSearch) {
    if (recents.length === 0) {
      return <EmptyState title="Find a remark" hint="Type at least 2 letters to search every site" />;
    }
    return (
      <section className="grid gap-row">
        <SectionHeading>Recent searches</SectionHeading>
        {recents.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => onPickRecent(term)}
            className="raised-sm pressable flex min-h-12.5 w-full items-center gap-3 rounded-row px-3.5 text-left [overflow-wrap:anywhere]"
          >
            <History className="size-5 shrink-0 text-ink-muted" strokeWidth={1.7} aria-hidden />
            {term}
          </button>
        ))}
      </section>
    );
  }

  if (failed) return <ErrorNotice message="Could not search." onRetry={onRetry} />;
  if (loading && suggestions.length === 0) return <SkeletonRows />;
  if (suggestions.length === 0) {
    return <EmptyState title={`No remarks match "${query}"`} hint="Check the spelling, or try fewer words" />;
  }

  return (
    <>
      <ul id="search-suggestion-list" role="listbox" aria-label="Suggestions" className="grid gap-row">
        {suggestions.map((hit, i) => (
          <li key={`${hit.source}:${hit.entryId}`} role="presentation">
            <SearchHitRow
              hit={hit}
              query={query}
              active={i === activeIndex}
              optionId={`search-option-${i}`}
              onSelect={onSelect}
            />
          </li>
        ))}
      </ul>
      <Button variant="raised" icon={Search} onClick={onSeeAll}>
        See all results
      </Button>
    </>
  );
}

export function ResultsBody(props: {
  query: string;
  results: SearchHit[];
  totalLoaded: number;
  hasMore: boolean;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  sourceFilter: Filter;
  onFilter: (f: Filter) => void;
  onSelect: (hit: SearchHit) => void;
  sentinelRef: RefObject<HTMLDivElement | null>;
}) {
  const { query, results, totalLoaded, hasMore, loading, failed, onRetry, sourceFilter, onFilter, onSelect, sentinelRef } = props;

  return (
    <div className="grid gap-row">
      <p className="text-sm text-ink-muted [overflow-wrap:anywhere]" role="status">
        {totalLoaded}
        {hasMore ? '+' : ''} found for &quot;{query}&quot;
      </p>
      <Segmented<Filter> label="Kind of entry" value={sourceFilter} onChange={onFilter} options={SOURCE_FILTERS} />

      {results.length === 0 && !loading && !failed ? (
        <EmptyState title="Nothing of this kind" />
      ) : (
        <ul className="grid gap-row">
          {results.map((hit) => (
            <li key={`${hit.source}:${hit.entryId}`}>
              <SearchHitRow hit={hit} query={query} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}

      {failed ? <ErrorNotice message="Could not search." onRetry={onRetry} /> : null}
      {loading ? <SkeletonRows /> : null}
      <div ref={sentinelRef} className="h-px" aria-hidden />
    </div>
  );
}
