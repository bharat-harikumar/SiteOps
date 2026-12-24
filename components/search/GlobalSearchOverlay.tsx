'use client';

import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { ResultsBody, SuggestBody } from '@/components/search/SearchBodies';
import { Button } from '@/components/ui/Button';
import { Field, TextInput } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { hitHref, useGlobalSearch } from '@/components/search/useGlobalSearch';
import type { SearchHit, SearchSource } from '@/components/search/useGlobalSearch';

type Props = {
  open: boolean;
  onClose: () => void;
};

export function GlobalSearchOverlay({ open, onClose }: Props) {
  const router = useRouter();
  const [sourceFilter, setSourceFilter] = useState<SearchSource | 'all'>('all');

  const search = useGlobalSearch();
  const {
    query,
    setQuery,
    mode,
    canSearch,
    suggestions,
    suggestionsLoading,
    suggestionsFailed,
    retrySuggestions,
    activeIndex,
    activeHit,
    moveActive,
    results,
    resultsHasMore,
    resultsLoading,
    resultsFailed,
    enterResults,
    loadMore,
    backToSuggest,
    recents,
  } = search;

  // Set when the overlay closes because we are navigating to a hit, so the
  // teardown below leaves the router's new history entry alone.
  const navigatingRef = useRef(false);

  const handleSelect = (hit: SearchHit) => {
    navigatingRef.current = true;
    onClose();
    router.push(hitHref(hit));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // In results, Escape steps back first; otherwise the sheet closes itself.
    if (e.key === 'Escape') {
      if (mode === 'results') {
        e.preventDefault();
        backToSuggest();
      }
      return;
    }
    if (mode !== 'suggest') return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeHit) handleSelect(activeHit);
      else if (canSearch) enterResults(query);
    }
  };

  const filteredResults = useMemo(
    () => (sourceFilter === 'all' ? results : results.filter((r) => r.source === sourceFilter)),
    [results, sourceFilter],
  );

  // Infinite-scroll sentinel for results mode.
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Not after a failure: watching again would retry in a loop.
    if (!open || mode !== 'results' || !resultsHasMore || resultsFailed) return undefined;
    const node = sentinelRef.current;
    if (!node) return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { rootMargin: '200px' },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [open, mode, resultsHasMore, resultsFailed, loadMore, filteredResults.length]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Search"
      closeLabel="Close search"
      placement="full"
      navigatingRef={navigatingRef}
    >
      <div className="mx-auto grid w-full max-w-2xl gap-card" onKeyDown={handleKeyDown}>
        <div className="sticky top-0 z-1 -mx-1 bg-page px-1 pb-1">
          <Field id="global-search" label="Search remarks across all sites">
            <TextInput
              id="global-search"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (mode === 'results') backToSuggest();
              }}
              maxLength={100}
              autoComplete="off"
              enterKeyHint="search"
              role="combobox"
              aria-expanded={mode === 'suggest' && suggestions.length > 0}
              aria-controls="search-suggestion-list"
              aria-activedescendant={activeIndex >= 0 ? `search-option-${activeIndex}` : undefined}
            />
          </Field>
        </div>

        {mode === 'results' && (
          <div>
            <Button variant="link" size="sm" icon={ArrowLeft} onClick={backToSuggest}>
              Back to suggestions
            </Button>
          </div>
        )}

        {mode === 'suggest' ? (
          <SuggestBody
            query={query}
            canSearch={canSearch}
            suggestions={suggestions}
            loading={suggestionsLoading}
            failed={suggestionsFailed}
            onRetry={() => void retrySuggestions()}
            activeIndex={activeIndex}
            recents={recents}
            onSelect={handleSelect}
            onPickRecent={(term) => setQuery(term)}
            onSeeAll={() => enterResults(query)}
          />
        ) : (
          <ResultsBody
            query={query}
            results={filteredResults}
            totalLoaded={results.length}
            hasMore={resultsHasMore}
            loading={resultsLoading}
            failed={resultsFailed}
            onRetry={() => (results.length ? loadMore() : enterResults(query))}
            sourceFilter={sourceFilter}
            onFilter={setSourceFilter}
            onSelect={handleSelect}
            sentinelRef={sentinelRef}
          />
        )}
      </div>
    </Sheet>
  );
}
