import { Skeleton } from "@/components/ui";

/** Shown instantly while a signed-in page streams in, so navigation never feels stuck. */
export function PageSkeleton() {
  return (
    <div aria-busy className="space-y-6">
      <Skeleton className="h-36 w-full rounded-3xl" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div aria-busy className="space-y-3">
      {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
    </div>
  );
}
