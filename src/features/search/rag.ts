import type { EntityType, OutreachFit, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createEmbedding, embeddingToSql } from "@/lib/openai";
import type { EntityCard, SearchFilters, StructuredAnswer } from "@/lib/types";
import {
  airlineToCard,
  engineMroToCard,
  mroToCard,
} from "@/features/companies/mappers";
import { CHAT_MODEL, getOpenAI } from "@/lib/openai";

export type RetrievedHit = {
  entityType: EntityType;
  entityId: string;
  title: string;
  sourceDataset: string;
  distance: number;
  card: EntityCard;
  contextBlock: string;
};

type SearchDocRow = {
  id: string;
  entityType: EntityType;
  entityId: string;
  title: string;
  subtitle: string | null;
  country: string | null;
  region: string | null;
  searchText: string;
  metadata: Prisma.JsonValue;
  distance: number;
};

const EUROPE_ALIASES = new Set([
  "europe",
  "eu",
  "european",
]);

export function inferFiltersFromQuery(query: string): SearchFilters {
  const q = query.toLowerCase();
  const filters: SearchFilters = {};

  if (q.includes("airline")) filters.entityTypes = ["AIRLINE"];
  if (q.includes("engine mro") || q.includes("leap") || q.includes("cfm")) {
    filters.entityTypes = ["ENGINE_MRO"];
  } else if (/\bmros?\b/.test(q) && !q.includes("engine")) {
    filters.entityTypes = ["MRO", "ENGINE_MRO"];
  }

  if (EUROPE_ALIASES.has("europe") && (q.includes("europe") || q.includes("european"))) {
    filters.region = "Europe";
  }

  const fleetMatch = q.match(/more than\s+(\d+)/) || q.match(/over\s+(\d+)/) || q.match(/>(\d+)/);
  if (fleetMatch) {
    filters.minFleetSize = Number(fleetMatch[1]);
    filters.entityTypes = ["AIRLINE"];
  }

  if (q.includes("warm prospect") || q.includes("warm prospects") || q.includes("hot prospect")) {
    filters.warmProspects = true;
    filters.outreachFit = q.includes("hot") && !q.includes("warm") ? ["HOT"] : ["HOT", "WARM"];
    filters.entityTypes = ["ENGINE_MRO"];
  }

  if (q.includes("leap")) {
    filters.engineType = "LEAP";
    filters.entityTypes = ["ENGINE_MRO"];
  }

  return filters;
}

export async function retrieveRelevantEntities(
  query: string,
  limit = 12,
  explicitFilters?: SearchFilters,
): Promise<RetrievedHit[]> {
  const filters = { ...inferFiltersFromQuery(query), ...explicitFilters };
  const embedding = await createEmbedding(query);
  const vector = embeddingToSql(embedding);

  const conditions: string[] = [`embedding IS NOT NULL`];
  const params: unknown[] = [vector];
  let paramIndex = 2;

  if (filters.entityTypes?.length) {
    conditions.push(`"entityType"::text = ANY($${paramIndex}::text[])`);
    params.push(filters.entityTypes);
    paramIndex += 1;
  }
  if (filters.region) {
    conditions.push(`("region" ILIKE $${paramIndex} OR "country" ILIKE $${paramIndex})`);
    params.push(`%${filters.region}%`);
    paramIndex += 1;
  }
  if (filters.country) {
    conditions.push(`"country" ILIKE $${paramIndex}`);
    params.push(`%${filters.country}%`);
    paramIndex += 1;
  }
  if (filters.warmProspects || filters.outreachFit?.length) {
    const fits = filters.outreachFit ?? ["HOT", "WARM"];
    conditions.push(`"entityType" = 'ENGINE_MRO'`);
    conditions.push(
      `COALESCE(metadata->>'outreachFit','') = ANY($${paramIndex}::text[])`,
    );
    params.push(fits);
    paramIndex += 1;
  }
  if (filters.engineType) {
    conditions.push(`metadata::text ILIKE $${paramIndex}`);
    params.push(`%${filters.engineType}%`);
    paramIndex += 1;
  }
  if (filters.minFleetSize != null) {
    conditions.push(`"entityType" = 'AIRLINE'`);
    conditions.push(`COALESCE((metadata->>'fleetSize')::int, 0) > $${paramIndex}`);
    params.push(filters.minFleetSize);
    paramIndex += 1;
  }

  params.push(limit);

  const sql = `
    SELECT id, "entityType", "entityId", title, subtitle, country, region, "searchText", metadata,
           (embedding <=> $1::vector) AS distance
    FROM "SearchDocument"
    WHERE ${conditions.join(" AND ")}
    ORDER BY embedding <=> $1::vector
    LIMIT $${paramIndex}
  `;

  const rows = await prisma.$queryRawUnsafe<SearchDocRow[]>(sql, ...params);
  return hydrateHits(rows);
}

async function hydrateHits(rows: SearchDocRow[]): Promise<RetrievedHit[]> {
  const airlineIds = rows.filter((r) => r.entityType === "AIRLINE").map((r) => r.entityId);
  const engineIds = rows.filter((r) => r.entityType === "ENGINE_MRO").map((r) => r.entityId);
  const mroIds = rows.filter((r) => r.entityType === "MRO").map((r) => r.entityId);

  const [airlines, engines, mros] = await Promise.all([
    airlineIds.length
      ? prisma.airline.findMany({
          where: { id: { in: airlineIds } },
          include: { primaryMro: true },
        })
      : Promise.resolve([]),
    engineIds.length
      ? prisma.engineMro.findMany({ where: { id: { in: engineIds } } })
      : Promise.resolve([]),
    mroIds.length
      ? prisma.mro.findMany({ where: { id: { in: mroIds } } })
      : Promise.resolve([]),
  ]);

  const airlineMap = new Map(airlines.map((a) => [a.id, a]));
  const engineMap = new Map(engines.map((e) => [e.id, e]));
  const mroMap = new Map(mros.map((m) => [m.id, m]));

  const hits: RetrievedHit[] = [];
  for (const row of rows) {
    if (row.entityType === "AIRLINE") {
      const airline = airlineMap.get(row.entityId);
      if (!airline) continue;
      const card = airlineToCard(airline);
      hits.push({
        entityType: "AIRLINE",
        entityId: airline.id,
        title: airline.name,
        sourceDataset: airline.sourceDataset,
        distance: Number(row.distance),
        card,
        contextBlock: formatAirlineContext(airline),
      });
    } else if (row.entityType === "ENGINE_MRO") {
      const engine = engineMap.get(row.entityId);
      if (!engine) continue;
      hits.push({
        entityType: "ENGINE_MRO",
        entityId: engine.id,
        title: engine.name,
        sourceDataset: engine.sourceDataset,
        distance: Number(row.distance),
        card: engineMroToCard(engine),
        contextBlock: formatEngineContext(engine),
      });
    } else {
      const mro = mroMap.get(row.entityId);
      if (!mro) continue;
      hits.push({
        entityType: "MRO",
        entityId: mro.id,
        title: mro.name,
        sourceDataset: mro.sourceDataset,
        distance: Number(row.distance),
        card: mroToCard(mro),
        contextBlock: formatMroContext(mro),
      });
    }
  }
  return hits;
}

type AirlineContext = {
  id: string;
  name: string;
  country: string | null;
  continent: string | null;
  tier: string | null;
  fleetSize: number | null;
  homeAirport: string | null;
  primaryMroName: string | null;
  aiSummary: string | null;
  score: number;
  scoreReason: string | null;
  sourceDataset: string;
  primaryMro?: { name: string } | null;
};

type EngineContext = {
  id: string;
  name: string;
  outreachFit: string | null;
  country: string | null;
  region: string | null;
  services: string | null;
  engineTypes: string[];
  keyRationale: string | null;
  score: number;
  scoreReason: string | null;
  sourceDataset: string;
};

type MroContext = {
  id: string;
  name: string;
  city: string | null;
  country: string | null;
  employees: string | null;
  facilities: string | null;
  notableStat: string | null;
  customerAirlineCount: number | null;
  totalCustomerFleet: number | null;
  score: number;
  scoreReason: string | null;
  sourceDataset: string;
};

function formatAirlineContext(a: AirlineContext): string {
  return [
    `Type: Airline`,
    `Name: ${a.name}`,
    `Country: ${a.country ?? "n/a"}`,
    `Continent: ${a.continent ?? "n/a"}`,
    `Tier: ${a.tier ?? "n/a"}`,
    `Fleet size: ${a.fleetSize ?? "n/a"}`,
    `Home airport: ${a.homeAirport ?? "n/a"}`,
    `Primary MRO: ${a.primaryMro?.name ?? a.primaryMroName ?? "n/a"}`,
    `Score: ${a.score}/5 (${a.scoreReason ?? ""})`,
    `Summary: ${a.aiSummary ?? ""}`,
    `Source: ${a.sourceDataset}`,
    `ID: ${a.id}`,
  ].join("\n");
}

function formatEngineContext(engine: EngineContext): string {
  return [
    `Type: Engine MRO`,
    `Name: ${engine.name}`,
    `Outreach fit: ${engine.outreachFit ?? "n/a"}`,
    `Country/Region: ${engine.country ?? "n/a"} / ${engine.region ?? "n/a"}`,
    `Services: ${engine.services ?? "n/a"}`,
    `Engine types: ${engine.engineTypes.join(", ") || "n/a"}`,
    `Rationale: ${engine.keyRationale ?? "n/a"}`,
    `Score: ${engine.score}/5 (${engine.scoreReason ?? ""})`,
    `Source: ${engine.sourceDataset}`,
    `ID: ${engine.id}`,
  ].join("\n");
}

function formatMroContext(mro: MroContext): string {
  return [
    `Type: MRO`,
    `Name: ${mro.name}`,
    `Location: ${mro.city ?? "n/a"}, ${mro.country ?? "n/a"}`,
    `Employees: ${mro.employees ?? "n/a"}`,
    `Facilities: ${mro.facilities ?? "n/a"}`,
    `Notable: ${mro.notableStat ?? "n/a"}`,
    `Customer airlines: ${mro.customerAirlineCount ?? "n/a"}`,
    `Customer fleet: ${mro.totalCustomerFleet ?? "n/a"}`,
    `Score: ${mro.score}/5 (${mro.scoreReason ?? ""})`,
    `Source: ${mro.sourceDataset}`,
    `ID: ${mro.id}`,
  ].join("\n");
}

export async function answerWithContext(
  query: string,
  hits: RetrievedHit[],
  history: Array<{ role: "user" | "assistant"; content: string }> = [],
): Promise<StructuredAnswer> {
  const context = hits.map((h, i) => `[#${i + 1}]\n${h.contextBlock}`).join("\n\n");

  const system = `You are AM Craft's aviation sales intelligence copilot.
Answer ONLY using the provided context records. Never invent companies.
Return strict JSON with keys:
summary (string),
reasoning (string),
supportingEntities (array of {entityType, entityId, name, whyRelevant}),
sources (array of {entityType, entityId, name, sourceDataset}),
followUps (array of 3 short follow-up questions).
entityType must be one of AIRLINE, ENGINE_MRO, MRO.
Use the exact IDs and source datasets from context.`;

  const completion = await getOpenAI().chat.completions.create({
    model: CHAT_MODEL,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      ...history.slice(-6),
      {
        role: "user",
        content: `Question: ${query}\n\nContext:\n${context || "No matching records."}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw) as StructuredAnswer;

  if (!parsed.supportingEntities?.length && hits.length) {
    parsed.supportingEntities = hits.slice(0, 5).map((h) => ({
      entityType: h.entityType,
      entityId: h.entityId,
      name: h.title,
      whyRelevant: "Retrieved as a top semantic match for this question.",
    }));
  }
  if (!parsed.sources?.length && hits.length) {
    parsed.sources = hits.slice(0, 8).map((h) => ({
      entityType: h.entityType,
      entityId: h.entityId,
      name: h.title,
      sourceDataset: h.sourceDataset,
    }));
  }
  if (!parsed.followUps?.length) {
    parsed.followUps = [
      "Which of these are the warmest prospects?",
      "Filter this list to Europe only.",
      "Show similar companies to the top result.",
    ];
  }

  return {
    summary: parsed.summary || "No summary generated.",
    reasoning: parsed.reasoning || "Insufficient context to expand reasoning.",
    supportingEntities: parsed.supportingEntities || [],
    sources: parsed.sources || [],
    followUps: parsed.followUps || [],
  };
}

export async function runSalesQuery(query: string): Promise<{
  answer: StructuredAnswer;
  cards: EntityCard[];
  hits: RetrievedHit[];
}> {
  const hits = await retrieveRelevantEntities(query);
  const answer = await answerWithContext(query, hits);
  const cards = hits.map((h) => h.card);
  return { answer, cards, hits };
}

export type { OutreachFit };
