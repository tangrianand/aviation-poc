import { CompanyCard } from "@/components/companies/company-card";
import { listEngineMroCards } from "@/features/companies/queries";

export const dynamic = "force-dynamic";

export default async function EngineMrosPage() {
  const engines = await listEngineMroCards();

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-slate-50">
          Engine MROs
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          {engines.length} shops from the Engine MRO Intelligence Network —
          including outreach fit and engine coverage (LEAP, CFM56, and more).
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {engines.map((company) => (
          <CompanyCard key={company.id} company={company} />
        ))}
      </div>
    </div>
  );
}
