import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyCard } from "@/components/companies/company-card";
import { ScoreStars } from "@/components/companies/score-stars";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { airlineToCard, engineMroToCard, mroToCard } from "@/features/companies/mappers";
import { getAirlineDetail } from "@/features/companies/queries";

export const dynamic = "force-dynamic";

export default async function AirlineDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const airline = await getAirlineDetail(id);
  if (!airline) notFound();

  const card = airlineToCard(airline);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-3">
        <Link href="/airlines" className="text-sm text-slate-500 hover:text-teal-300">
          ← Airlines
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Badge className="mb-2">Airline</Badge>
            <h2 className="text-4xl font-semibold tracking-tight text-slate-50">
              {airline.name}
            </h2>
            <p className="mt-2 text-slate-400">
              {[airline.country, airline.continent].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="text-right">
            <ScoreStars score={airline.score} className="justify-end text-xl" />
            <p className="mt-2 max-w-xs text-xs text-slate-500">{airline.scoreReason}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Detail label="Website" value={airline.website || "—"} />
        <Detail label="Employees" value={airline.employees || "—"} />
        <Detail label="Fleet size" value={airline.fleetSize?.toString() || "—"} />
        <Detail label="Home airport" value={airline.homeAirport || "—"} />
        <Detail label="Tier" value={airline.tier || "—"} />
        <Detail
          label="Primary MRO"
          value={
            airline.primaryMro ? (
              <Link href={`/mros/${airline.primaryMro.id}`} className="text-teal-300 hover:underline">
                {airline.primaryMro.name}
              </Link>
            ) : (
              airline.primaryMroName || "—"
            )
          }
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>AI Summary</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-slate-300">
          {airline.aiSummary || "—"}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Strategic Notes</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-slate-300">
          {airline.strategicNotes || "—"}
        </CardContent>
      </Card>

      <CompanyCard company={card} />

      {airline.engineMros.length ? (
        <section className="space-y-4">
          <h3 className="text-xl font-semibold">Linked engine MROs</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {airline.engineMros.map((link) => (
              <CompanyCard key={link.engineMroId} company={engineMroToCard(link.engineMro)} />
            ))}
          </div>
        </section>
      ) : null}

      {airline.primaryMro ? (
        <section className="space-y-4">
          <h3 className="text-xl font-semibold">Primary MRO</h3>
          <CompanyCard company={mroToCard(airline.primaryMro)} />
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
