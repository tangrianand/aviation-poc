import { CompanyCard } from "@/components/companies/company-card";
import { listMroCards } from "@/features/companies/queries";

export const dynamic = "force-dynamic";

export default async function MrosPage() {
  const mros = await listMroCards();

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-slate-50">MROs</h2>
        <p className="mt-2 text-sm text-slate-400">
          {mros.length} airframe / general MRO companies from the MRO Overview
          dataset.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {mros.map((company) => (
          <CompanyCard key={company.id} company={company} />
        ))}
      </div>
    </div>
  );
}
