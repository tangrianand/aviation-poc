import { Suspense } from "react";
import { SearchExperience } from "@/components/search/search-experience";
import { Skeleton } from "@/components/ui/skeleton";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      }
    >
      <SearchExperience />
    </Suspense>
  );
}
