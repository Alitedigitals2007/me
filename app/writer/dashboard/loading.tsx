import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import { SkeletonCard, SkeletonStat, SkeletonText } from '@/components/app/UiKit';

const writerNavItems = [
  { href: '/writer/dashboard', label: 'Dashboard', icon: '🏠' },
  { href: '/writer/stories/new', label: 'New Story', icon: '✍️' },
  { href: '/writer/stats', label: 'Stats', icon: '📊' },
  { href: '/writer/profile', label: 'Profile', icon: '👤' }
];

export default function Loading() {
  return (
    <AppShell navItems={writerNavItems}>
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div className="flex flex-col gap-1">
            <SkeletonText lines={1} className="w-48" />
            <SkeletonText lines={1} className="w-64" />
          </div>
          <div className="w-24 h-10 rounded-full bg-ink/5 animate-pulse" />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(3)].map((_, i) => (
            <SkeletonStat key={i} />
          ))}
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl bg-paper ring-1 ring-line">
          {[...Array(4)].map((_, i) => (
            <SkeletonCard key={i} className="h-10 px-5 py-2.5 rounded-full" />
          ))}
        </div>

        <div className="space-y-4 mt-6">
          {[...Array(3)].map((_, i) => (
            <SkeletonCard key={i} className="h-24" />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
