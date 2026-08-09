import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyCard } from "@/components/companies/company-card";
import { ScoreStars } from "@/components/companies/score-stars";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { airlineToCard, engineMroToCard, mroToCard } from "@/features/companies/mappers";
import { getMroDetail } from "@/features/companies/queries";

export const dynamic = "force-dynamic";

export default async function MroDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const mro = await getMroDetail(id);
  if (!mro) notFound();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-3">
        <Link href="/mros" className="text-sm text-slate-500 hover:text-teal-300">
          ← MROs
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Badge className="mb-2">MRO</Badge>
            <h2 className="text-4xl font-semibold tracking-tight text-slate-50">
              {mro.name}
            </h2>
            <p className="mt-2 text-slate-400">
              {[mro.city, mro.country].filter(Boolean).join(", ")}
            </p>
          </div>
          <div className="text-right">
            <ScoreStars score={mro.score} className="justify-end text-xl" />
            <p className="mt-2 max-w-xs text-xs text-slate-500">{mro.scoreReason}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Detail label="Website" value={mro.website || "—"} />
        <Detail label="Employees" value={mro.employees || "—"} />
        <Detail label="Facilities" value={mro.facilities || "—"} />
        <Detail label="Notable stat" value={mro.notableStat || "—"} />
        <Detail
          label="Customer airlines"
          value={mro.customerAirlineCount?.toString() || "—"}
        />
        <Detail
          label="Customer fleet"
          value={mro.totalCustomerFleet?.toString() || "—"}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>AI Summary</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-slate-300">
          {mro.aiSummary || "—"}
        </CardContent>
      </Card>

      <CompanyCard company={mroToCard(mro)} />

      {mro.airlines.length ? (
        <section className="space-y-4">
          <h3 className="text-xl font-semibold">Airlines listing this as primary MRO</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {mro.airlines.map((airline) => (
              <CompanyCard key={airline.id} company={airlineToCard(airline)} />
            ))}
          </div>
        </section>
      ) : null}

      {mro.engineMros.length ? (
        <section className="space-y-4">
          <h3 className="text-xl font-semibold">Related engine MROs</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {mro.engineMros.map((link) => (
              <CompanyCard key={link.engineMroId} company={engineMroToCard(link.engineMro)} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
      </CardHeader>
      <CardContent className="text-sm text-slate-200">{value}</CardContent>
    </Card>
  );
}
