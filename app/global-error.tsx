'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#10172b] px-4 text-center text-[#edf3f8]">
        <h1 className="text-3xl font-extrabold tracking-tight">Cutline encountered an error</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          We’ve been notified. Please refresh or try again.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-lg bg-[#2dd4bf] px-5 py-2.5 text-sm font-bold text-[#10172b]"
        >
          Reload page
        </button>
      </body>
    </html>
  );
}
