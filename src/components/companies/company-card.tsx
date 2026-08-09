import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { EntityCard } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScoreStars } from "@/components/companies/score-stars";
import { entityTypeLabel } from "@/features/companies/mappers";

export function CompanyCard({ company }: { company: EntityCard }) {
  return (
    <Card className="group h-full transition-colors hover:border-teal-500/30">
      <CardHeader className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Badge className="mb-2 border-teal-500/20 bg-teal-500/10 text-teal-300">
              {entityTypeLabel(company.entityType)}
            </Badge>
            <CardTitle>
              <Link href={company.href} className="hover:text-teal-300">
                {company.name}
              </Link>
            </CardTitle>
            <p className="mt-1 text-sm text-slate-400">
              {[company.country, company.region].filter(Boolean).join(" · ") || "—"}
            </p>
          </div>
          <ScoreStars score={company.score} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {company.badges.slice(0, 4).map((badge) => (
            <Badge key={badge}>{badge}</Badge>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <Field label="Website">
          {company.website ? (
            <a
              href={company.website}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-teal-300 hover:underline"
            >
              {company.website.replace(/^https?:\/\//, "")}
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            "—"
          )}
        </Field>
        <Field label="Employees">{company.employees || "—"}</Field>
        <Field label="Capabilities">
          {company.capabilities.length
            ? company.capabilities.slice(0, 3).join(" · ")
            : "—"}
        </Field>
        <Field label="Customers">
          {company.customers.length ? company.customers.slice(0, 2).join(" · ") : "—"}
        </Field>
        <Field label="AI Summary">
          <span className="line-clamp-3 text-slate-300">
            {company.aiSummary || "—"}
          </span>
        </Field>
        <Field label="Strategic Notes">
          <span className="line-clamp-2 text-slate-400">
            {company.strategicNotes || "—"}
          </span>
        </Field>
        {company.scoreReason ? (
          <p className="text-xs text-slate-500">Why this score: {company.scoreReason}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-1 text-[11px] uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <div className="text-slate-200">{children}</div>
    </div>
  );
}
