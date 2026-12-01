import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import { SkeletonCard, SkeletonStat, SkeletonText } from '@/components/app/UiKit';

export default function Loading() {
  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div className="flex flex-col gap-1">
            <SkeletonText lines={1} className="w-48" />
            <SkeletonText lines={1} className="w-64" />
          </div>
          <div className="w-20 h-10 rounded-full bg-ink/5 animate-pulse" />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <SkeletonStat key={i} />
          ))}
        </div>

        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <SkeletonText lines={2} />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            {[...Array(4)].map((_, i) => (
              <SkeletonCard key={i} className="h-32" />
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <SkeletonText lines={2} />
          <div className="space-y-4 mt-6">
            {[...Array(3)].map((_, i) => (
              <SkeletonCard key={i} className="h-24" />
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <SkeletonText lines={2} />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-6">
            {[...Array(3)].map((_, i) => (
              <SkeletonCard key={i} className="h-48" />
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
