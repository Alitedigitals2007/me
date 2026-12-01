import { SkeletonCard, SkeletonStat, SkeletonText } from '@/components/app/UiKit';

export default function Loading() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <SkeletonText lines={1} className="w-20 h-3" />
          <SkeletonText lines={1} className="w-56 h-8" />
        </div>
        <SkeletonCard className="h-11 w-28 rounded-full" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <SkeletonStat key={i} />
        ))}
      </div>

      <div className="rounded-2xl bg-card ring-1 shadow-card p-6">
        <SkeletonText lines={1} className="w-40 mb-6" />
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-paper ring-1 ring-line p-1 mb-5">
          {[...Array(4)].map((_, i) => (
            <SkeletonCard key={i} className="h-9 w-20 rounded-full" />
          ))}
        </div>
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <SkeletonCard key={i} className="h-24" />
          ))}
        </div>
      </div>
    </div>
  );
}
