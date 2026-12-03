import { Skeleton } from "../../components/skeleton";

export default function Loading() {
  return (
    <div className="min-w-0 p-4 sm:p-6 lg:p-8" role="status" aria-label="Cargando">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-3 h-9 w-80" />
      <div className="mt-8 grid grid-cols-4 gap-8 sm:grid-cols-6 lg:grid-cols-8">
        {Array.from({ length: 13 }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-2"><Skeleton className="h-16 w-16 rounded-2xl" /><Skeleton className="h-3 w-16" /></div>
        ))}
      </div>
    </div>
  );
}
