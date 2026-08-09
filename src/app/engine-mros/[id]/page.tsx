import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyCard } from "@/components/companies/company-card";
import { ScoreStars } from "@/components/companies/score-stars";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { airlineToCard, engineMroToCard, mroToCard } from "@/features/companies/mappers";
import { getEngineMroDetail } from "@/features/companies/queries";

export const dynamic = "force-dynamic";

export default async function EngineMroDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const engine = await getEngineMroDetail(id);
  if (!engine) notFound();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-3">
        <Link
          href="/engine-mros"
          className="text-sm text-slate-500 hover:text-teal-300"
        >
          ← Engine MROs
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Badge className="mb-2">Engine MRO</Badge>
            <h2 className="text-4xl font-semibold tracking-tight text-slate-50">
              {engine.name}
            </h2>
            <p className="mt-2 text-slate-400">
              {[engine.city, engine.country, engine.region].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="text-right">
            <ScoreStars score={engine.score} className="justify-end text-xl" />
            <p className="mt-2 max-w-xs text-xs text-slate-500">{engine.scoreReason}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Detail label="Website" value={engine.website || "—"} />
        <Detail label="Outreach fit" value={engine.outreachFit || "—"} />
        <Detail label="Tier" value={engine.tier || "—"} />
        <Detail label="Parent company" value={engine.parentCompany || "—"} />
        <Detail label="Focus" value={engine.focusCategory || "—"} />
        <Detail
          label="Engine types"
          value={engine.engineTypes.join(", ") || "—"}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Services</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-slate-300">
          {engine.services || "—"}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Key rationale (AM Craft)</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-slate-300">
          {engine.keyRationale || "—"}
        </CardContent>
      </Card>

      <CompanyCard company={engineMroToCard(engine)} />

      {engine.mros.length ? (
        <section className="space-y-4">
          <h3 className="text-xl font-semibold">Related MROs</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {engine.mros.map((link) => (
              <CompanyCard key={link.mroId} company={mroToCard(link.mro)} />
            ))}
          </div>
        </section>
      ) : null}

      {engine.airlines.length ? (
        <section className="space-y-4">
          <h3 className="text-xl font-semibold">Linked airlines</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {engine.airlines.map((link) => (
              <CompanyCard key={link.airlineId} company={airlineToCard(link.airline)} />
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
