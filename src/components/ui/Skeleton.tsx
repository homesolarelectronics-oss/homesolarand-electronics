/**
 * Shape-matched skeleton primitives. Every block mirrors the real element it
 * stands in for (media aspect ratio, line count, action row) so content lands
 * without a layout jump. Purely presentational and server-safe.
 */

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-[6px] bg-tile ${className}`} />;
}

export function ProductCardSkeleton({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <div className="flex h-full flex-col overflow-hidden rounded-[5px] border border-line bg-white">
        <Skeleton className="h-[112px] w-full rounded-none" />
        <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2">
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="mt-2 h-4 w-full" />
          <Skeleton className="mt-1.5 h-4 w-2/3" />
          <div className="mt-auto flex items-center gap-1.5 pt-3">
            <Skeleton className="h-7 flex-1" />
            <Skeleton className="h-7 w-7" />
          </div>
          <Skeleton className="mt-2 h-9 w-full rounded-[8px] md:rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[5px] border border-line bg-white">
      <Skeleton className="h-[200px] w-full rounded-none" />
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
        <Skeleton className="mx-auto h-3 w-24" />
        <Skeleton className="mx-auto mt-3 h-5 w-4/5" />
        <Skeleton className="mx-auto mt-2 h-3.5 w-full" />
        <Skeleton className="mx-auto mt-1.5 h-3.5 w-2/3" />
        <div className="mt-auto flex items-center gap-2 pt-4">
          <Skeleton className="h-7 flex-1" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>
        <Skeleton className="mt-3 h-11 w-full rounded-[8px] md:rounded-full" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({
  count = 8,
  className = "grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-9 lg:grid-cols-3 xl:grid-cols-4",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className} aria-label="Loading products" role="status">
      {Array.from({ length: count }).map((_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="container-page pb-7 pt-7 lg:pb-10 lg:pt-10" aria-hidden="true">
      <Skeleton className="h-12 w-full max-w-[420px] rounded-full" />
      <div className="mx-auto mt-6 max-w-[1120px]">
        <Skeleton className="h-14 w-full rounded-[8px]" />
        <div className="mt-3 flex gap-2">
          <Skeleton className="h-8 w-24 rounded-full" />
          <Skeleton className="h-8 w-28 rounded-full" />
          <Skeleton className="hidden h-8 w-32 rounded-full sm:block" />
        </div>
      </div>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div role="status" aria-label="Loading storefront">
      <div className="bg-[linear-gradient(180deg,#fff8f0_0%,#fffdfb_48%,#f8fafc_100%)]">
        <HeroSkeleton />
      </div>
      <div className="container-page py-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[280px] rounded-[5px]" />
          ))}
        </div>
      </div>
      <div className="container-page py-8">
        <div className="flex gap-5">
          <Skeleton className="hidden h-[440px] w-[300px] shrink-0 rounded-[8px] lg:block" />
          <div className="grid flex-1 grid-cols-2 gap-4 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        </div>
      </div>
      <div className="container-page py-8">
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}

export function SearchSkeleton() {
  return (
    <div className="container-page py-6 sm:py-10" role="status" aria-label="Loading search results">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-7 h-10 w-72 max-w-full" />
      <Skeleton className="mt-6 h-12 w-full max-w-[620px]" />
      <Skeleton className="mt-7 h-40 w-full rounded-[8px]" />
      <Skeleton className="mt-7 h-4 w-32" />
      <div className="mt-6">
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}

export function CategorySkeleton() {
  return (
    <div className="container-page py-6 sm:py-10" role="status" aria-label="Loading category">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-6 h-[164px] w-full rounded-[4px]" />
      <Skeleton className="mt-8 h-4 w-48" />
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[68px] rounded-[6px]" />
        ))}
      </div>
      <div className="mt-8">
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="bg-[#eef1f5] pb-16 pt-5 lg:pb-20 lg:pt-8" role="status" aria-label="Loading product">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center gap-5">
          <Skeleton className="h-11 w-28 rounded-full" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <div className="border border-line bg-white p-5 sm:p-8 lg:p-10">
          <div className="flex items-center gap-3 border-b border-line pb-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
            <div>
              <Skeleton className="aspect-[4/3] w-full rounded-[6px]" />
              <div className="mt-4 flex gap-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 w-16 rounded-[5px]" />
                ))}
              </div>
            </div>
            <div>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-3 h-9 w-4/5" />
              <Skeleton className="mt-3 h-4 w-full" />
              <Skeleton className="mt-2 h-4 w-3/4" />
              <Skeleton className="mt-7 h-12 w-48" />
              <Skeleton className="mt-6 h-24 w-full rounded-[6px]" />
              <Skeleton className="mt-5 h-12 w-full rounded-[6px]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading dashboard">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="mt-2 h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-[8px] border border-admin-line bg-white p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-7 w-28" />
            <Skeleton className="mt-2 h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="rounded-[8px] border border-admin-line bg-white p-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-8 w-24" />
          <Skeleton className="ml-auto h-8 w-20" />
        </div>
        <div className="mt-4 space-y-2">
          <Skeleton className="h-9 w-full rounded-[4px]" />
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-[4px]" />
          ))}
        </div>
      </div>
    </div>
  );
}
