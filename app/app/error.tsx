'use client';

import { useEffect } from 'react';

import { isChunkLoadError, shouldReloadOnce } from '@/lib/pwa/chunkError';
import { RouteError } from '@/components/ui/RouteError';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error('App route error', error);
    // A file from before an update. This page is already lost, so fetching the
    // new version costs nothing.
    if (isChunkLoadError(error) && navigator.onLine && shouldReloadOnce(window.sessionStorage, Date.now())) {
      window.location.reload();
    }
  }, [error]);

  return (
    <RouteError
      title="Something went wrong"
      message="This page didn't open. Everything you saved is safe."
      reset={reset}
      backLabel="Go to Home"
    />
  );
}
