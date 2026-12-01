import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import { SkeletonCard, SkeletonStat, SkeletonText } from '@/components/app/UiKit';

const adminNavItems = [
  { href: '/admin', label: 'Dashboard', icon: '🏠' },
  { href: '/admin/academy', label: 'Academy', icon: '📚' },
  { href: '/admin/students', label: 'Students', icon: '🎓' },
  { href: '/admin/submissions', label: 'Submissions', icon: '📝' }
];

export default function Loading() {
  return (
    <AppShell navItems={adminNavItems}>
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div className="flex flex-col gap-1">
            <SkeletonText lines={1} className="w-48" />
            <SkeletonText lines={1} className="w-64" />
          </div>
          <div className="flex gap-2">
            <SkeletonCard className="h-10 px-5 py-2.5 rounded-full w-20" />
            <SkeletonCard className="h-10 px-5 py-2.5 rounded-full w-24" />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(11)].map((_, i) => (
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
              <SkeletonCard key={i} className="h-16" />
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
