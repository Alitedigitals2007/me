import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import { SkeletonCard, SkeletonText } from '@/components/app/UiKit';

const studentNavItems = [
  { href: '/dashboard', label: 'Dashboard', icon: '🏠' },
  { href: '/student/assignments', label: 'Assignments', icon: '📝' },
  { href: '/academy', label: 'Academy', icon: '📚' },
  { href: '/profile', label: 'Profile', icon: '👤' }
];

export default function Loading() {
  return (
    <AppShell navItems={studentNavItems}>
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div className="flex flex-col gap-1">
            <SkeletonText lines={1} className="w-48" />
            <SkeletonText lines={1} className="w-64" />
          </div>
          <div className="w-24 h-10 rounded-full bg-ink/5 animate-pulse" />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <SkeletonCard className="h-64" />
            <SkeletonCard className="h-32" />
            <SkeletonCard className="h-24" />
            {[...Array(2)].map((_, i) => (
              <SkeletonCard key={i} className="h-24" />
            ))}
          </div>
          <aside className="lg:col-span-1">
            <SkeletonCard className="h-80" />
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
