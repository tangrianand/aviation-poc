import { AirlineInfiniteList } from "@/components/companies/airline-infinite-list";
import { listAirlineCardsPage } from "@/features/companies/queries";

export const revalidate = 120;

export default async function AirlinesPage() {
  const { items, total, page, pageSize, totalPages } =
    await listAirlineCardsPage(1);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-slate-50">
          Airlines
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          {total} operators from the Global Fleet Intelligence report. Scroll to
          load more.
        </p>
      </div>
      <AirlineInfiniteList
        initialItems={items}
        initialPage={page}
        total={total}
        pageSize={pageSize}
        totalPages={totalPages}
      />
    </div>
  );
}
