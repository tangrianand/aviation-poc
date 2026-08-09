import Link from "next/link";
import type { EntityCard, StructuredAnswer } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CompanyCard } from "@/components/companies/company-card";
import { entityTypeLabel } from "@/features/companies/mappers";

export function AnswerPanel({
  answer,
  cards,
  onFollowUp,
  isStreaming = false,
}: {
  answer: StructuredAnswer;
  cards: EntityCard[];
  onFollowUp?: (q: string) => void;
  isStreaming?: boolean;
}) {
  const cardMap = new Map(cards.map((c) => [`${c.entityType}:${c.id}`, c]));
  const entities =
    answer.supportingEntities.length > 0
      ? answer.supportingEntities
      : cards.slice(0, 8).map((c) => ({
          entityType: c.entityType,
          entityId: c.id,
          name: c.name,
          whyRelevant: "Top semantic match for this question.",
        }));

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed text-slate-300">
          <p className="whitespace-pre-wrap">
            {answer.summary || (isStreaming ? "" : "—")}
            {isStreaming ? (
              <span className="ml-0.5 inline-block h-4 w-1 animate-pulse bg-teal-300 align-middle" />
            ) : null}
          </p>
          {answer.reasoning ? (
            <div>
              <p className="mb-2 text-[11px] uppercase tracking-wide text-slate-500">
                Reasoning
              </p>
              <p className="whitespace-pre-wrap">{answer.reasoning}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {entities.length || cards.length ? (
        <section className="space-y-4">
          <h3 className="text-lg font-semibold text-slate-50">
            Supporting companies
          </h3>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {entities.map((entity) => {
              const card = cardMap.get(`${entity.entityType}:${entity.entityId}`);
              if (card) {
                return (
                  <CompanyCard
                    key={`${entity.entityType}-${entity.entityId}`}
                    company={card}
                  />
                );
              }
              return (
                <Card key={`${entity.entityType}-${entity.entityId}`}>
                  <CardHeader>
                    <Badge>{entityTypeLabel(entity.entityType)}</Badge>
                    <CardTitle className="text-base">{entity.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-slate-400">
                    {entity.whyRelevant}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      {answer.sources.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Sources</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {answer.sources.map((source) => (
              <Badge key={`${source.entityType}-${source.entityId}`}>
                {source.sourceDataset} · {source.name}
              </Badge>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {!isStreaming && answer.followUps.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Suggested follow-ups</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {answer.followUps.map((q) =>
              onFollowUp ? (
                <button
                  key={q}
                  type="button"
                  onClick={() => onFollowUp(q)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-left text-sm text-slate-300 transition hover:border-teal-500/40 hover:text-teal-200"
                >
                  {q}
                </button>
              ) : (
                <Link
                  key={q}
                  href={`/?q=${encodeURIComponent(q)}`}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-300 transition hover:border-teal-500/40 hover:text-teal-200"
                >
                  {q}
                </Link>
              ),
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
