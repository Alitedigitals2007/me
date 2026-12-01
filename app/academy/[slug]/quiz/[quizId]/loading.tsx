import AppShell from '@/components/app/AppShell';
import { SkeletonCard, SkeletonText } from '@/components/app/UiKit';

export default function Loading() {
  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex flex-col gap-1.5">
          <SkeletonText lines={1} className="w-28 h-3" />
          <SkeletonText lines={1} className="w-64 h-8" />
        </div>
        <div className="rounded-2xl bg-card ring-1 shadow-card p-6">
          <SkeletonText lines={2} />
        </div>
        <div className="rounded-2xl bg-card ring-1 shadow-card p-6">
          <SkeletonCard className="h-80" />
        </div>
      </div>
    </AppShell>
  );
}
