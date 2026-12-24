'use client';

import { useEffect } from 'react';

import { RouteError } from '@/components/ui/RouteError';

export default function SiteDetailError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error('Site detail error', error);
  }, [error]);

  return (
    <RouteError
      title="Couldn't load site"
      message="The site detail failed to load. Try again or go back to the site list."
      reset={reset}
      backLabel="Back to sites"
    />
  );
}
