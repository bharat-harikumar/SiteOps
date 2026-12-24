'use client';

import { useEffect } from 'react';

import { RouteError } from '@/components/ui/RouteError';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error('App route error', error);
  }, [error]);

  return (
    <RouteError
      title="Something went wrong"
      message="We hit an unexpected error loading this page. Anything you had already saved is safe; unsaved changes on this screen may need re-entering."
      reset={reset}
      backLabel="Back to dashboard"
    />
  );
}
