import { CompanyCard } from "@/components/companies/company-card";
import { listEngineMroCards, listMroCards } from "@/features/companies/queries";

export const dynamic = "force-dynamic";

export default async function MrosPage() {
  const [mros, engines] = await Promise.all([listMroCards(), listEngineMroCards()]);

  return (
    <div className="mx-auto max-w-7xl space-y-10">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-slate-50">MROs</h2>
        <p className="mt-2 text-sm text-slate-400">
          Airframe / general MROs and engine MRO intelligence network.
        </p>
      </div>

      <section className="space-y-4">
        <h3 className="text-xl font-semibold text-slate-100">
          MRO companies ({mros.length})
        </h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mros.map((company) => (
            <CompanyCard key={company.id} company={company} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-semibold text-slate-100">
          Engine MROs ({engines.length})
        </h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {engines.map((company) => (
            <CompanyCard key={company.id} company={company} />
          ))}
        </div>
      </section>
    </div>
  );
}
