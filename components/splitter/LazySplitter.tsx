'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/label';
import type { PlanRecord } from '@/lib/types';

const DropzoneSplitter = dynamic(() => import('./DropzoneSplitter'), {
  ssr: false,
  loading: () => (
    <div className="grid min-h-[420px] grid-cols-1 overflow-hidden rounded-panel border border-border-blue bg-white shadow-soft lg:grid-cols-12">
      <div className="flex flex-col items-center justify-center p-8 lg:col-span-7">
        <Skeleton className="h-14 w-14 rounded-control" />
        <Skeleton className="mt-4 h-6 w-56" />
        <Skeleton className="mt-2 h-4 w-72" />
      </div>
      <div className="space-y-4 border-t border-border p-8 lg:col-span-5 lg:border-l lg:border-t-0">
        <Skeleton className="h-24 w-full rounded-control" />
        <Skeleton className="h-12 w-full rounded-control" />
        <Skeleton className="h-24 w-full rounded-control" />
        <Skeleton className="h-12 w-full rounded-control" />
      </div>
    </div>
  ),
});

interface LazySplitterProps {
  planLimits?: PlanRecord['limits'];
  planName?: string;
  isLoggedIn?: boolean;
  defaultClipSeconds?: number;
}

export default function LazySplitter(props: LazySplitterProps) {
  return <DropzoneSplitter {...props} />;
}
