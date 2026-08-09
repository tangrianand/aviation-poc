import { CompanyCard } from "@/components/companies/company-card";
import { getDatasetCounts, listAllCompanyCards } from "@/features/companies/queries";

export const dynamic = "force-dynamic";

export default async function CompaniesPage() {
  const [companies, counts] = await Promise.all([
    listAllCompanyCards(40),
    getDatasetCounts(),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-slate-50">
          Companies
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Unified view across {counts.total} records ({counts.airlines} airlines ·{" "}
          {counts.engineMros} engine MROs · {counts.mros} MROs).
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {companies.map((company) => (
          <CompanyCard
            key={`${company.entityType}-${company.id}`}
            company={company}
          />
        ))}
      </div>
    </div>
  );
}
