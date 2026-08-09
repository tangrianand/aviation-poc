"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { CompanyCard } from "@/components/companies/company-card";
import type { EntityCard } from "@/lib/types";

type PageResponse = {
  items: EntityCard[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
};

export function AirlineInfiniteList({
  initialItems,
  initialPage,
  total,
  totalPages,
}: {
  initialItems: EntityCard[];
  initialPage: number;
  total: number;
  pageSize: number;
  totalPages: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [page, setPage] = useState(initialPage);
  const [hasMore, setHasMore] = useState(initialPage < totalPages);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef(false);

  const loadMore = useCallback(() => {
    if (loadingRef.current || !hasMore || isPending) return;
    loadingRef.current = true;

    startTransition(async () => {
      try {
        const nextPage = page + 1;
        const res = await fetch(`/api/airlines?page=${nextPage}`);
        if (!res.ok) throw new Error("Failed to load more airlines");
        const data = (await res.json()) as PageResponse;

        setItems((prev) => {
          const seen = new Set(prev.map((i) => i.id));
          const merged = [...prev];
          for (const item of data.items) {
            if (!seen.has(item.id)) merged.push(item);
          }
          return merged;
        });
        setPage(data.page);
        setHasMore(data.hasMore);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load more");
      } finally {
        loadingRef.current = false;
      }
    });
  }, [hasMore, isPending, page]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { rootMargin: "240px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((company) => (
          <CompanyCard key={company.id} company={company} />
        ))}
      </div>

      <div ref={sentinelRef} className="flex flex-col items-center gap-2 py-4">
        {error ? (
          <p className="text-sm text-rose-300">{error}</p>
        ) : null}
        {hasMore || isPending ? (
          <p className="inline-flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading more airlines…
          </p>
        ) : (
          <p className="text-sm text-slate-500">
            Showing all {total} airlines
          </p>
        )}
      </div>
    </div>
  );
}
