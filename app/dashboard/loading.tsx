import { SkeletonCard, SkeletonStat, SkeletonText } from '@/components/app/UiKit';

export default function Loading() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <SkeletonText lines={1} className="w-20 h-3" />
          <SkeletonText lines={1} className="w-56 h-8" />
        </div>
        <div className="flex gap-2">
          <SkeletonCard className="h-10 w-28 rounded-full" />
          <SkeletonCard className="h-10 w-24 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <SkeletonStat key={i} />
        ))}
      </div>

      <div className="rounded-2xl bg-card ring-1 shadow-card p-6">
        <SkeletonText lines={1} className="w-40 mb-6" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <SkeletonCard key={i} className="h-32" />
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-card ring-1 shadow-card p-6">
        <SkeletonText lines={1} className="w-32 mb-6" />
        <div className="grid sm:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <SkeletonCard key={i} className="h-28" />
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-card ring-1 shadow-card p-6">
        <SkeletonText lines={1} className="w-36 mb-6" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(3)].map((_, i) => (
            <SkeletonCard key={i} className="h-48" />
          ))}
        </div>
      </div>
    </div>
  );
}
