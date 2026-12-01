import AppShell from '@/components/app/AppShell';
import { SkeletonCard, SkeletonText } from '@/components/app/UiKit';

export default function Loading() {
  return (
    <AppShell>
      <div className="space-y-8">
        <SkeletonText lines={1} className="w-64 h-3" />
        <div className="flex flex-col gap-1.5">
          <SkeletonText lines={1} className="w-32 h-3" />
          <SkeletonText lines={1} className="w-80 h-8" />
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
