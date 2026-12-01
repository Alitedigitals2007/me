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
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted mb-4">
          <SkeletonText lines={1} className="w-24" />
          <span>/</span>
          <SkeletonText lines={1} className="w-48" />
          <span>/</span>
          <SkeletonText lines={1} className="w-16" />
        </div>
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <SkeletonText lines={2} />
        </div>
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <SkeletonCard className="h-80" />
        </div>
      </div>
    </AppShell>
  );
}
