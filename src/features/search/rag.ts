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
import { namesLikelyMatch } from "@/lib/name-match";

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

const EUROPE_ALIASES = new Set(["europe", "eu", "european"]);

export function inferFiltersFromQuery(query: string): SearchFilters {
  const q = query.toLowerCase();
  const filters: SearchFilters = {};

  if (q.includes("airline")) filters.entityTypes = ["AIRLINE"];
  if (q.includes("engine mro") || q.includes("leap") || q.includes("cfm")) {
    filters.entityTypes = ["ENGINE_MRO"];
  } else if (/\bmros?\b/.test(q) && !q.includes("engine")) {
    filters.entityTypes = ["MRO", "ENGINE_MRO"];
  }

  if ([...EUROPE_ALIASES].some((alias) => q.includes(alias))) {
    filters.region = "Europe";
  }

  const fleetMatch =
    q.match(/more than\s+(\d+)/) ||
    q.match(/over\s+(\d+)/) ||
    q.match(/>(\d+)/) ||
    q.match(/(\d+)\+\s*aircraft/);
  if (fleetMatch) {
    filters.minFleetSize = Number(fleetMatch[1]);
  }

  const wantsWarm =
    q.includes("warm prospect") ||
    q.includes("warm prospects") ||
    q.includes("hot prospect") ||
    q.includes("hot prospects") ||
    (q.includes("warm") && (q.includes("mro") || q.includes("primary")));

  if (wantsWarm) {
    filters.warmProspects = true;
    filters.outreachFit =
      q.includes("hot") && !q.includes("warm") ? ["HOT"] : ["HOT", "WARM"];
  }

  if (q.includes("leap")) {
    filters.engineType = "LEAP";
    if (!filters.minFleetSize) filters.entityTypes = ["ENGINE_MRO"];
  }

  // Cross-dataset: fleet + warm/primary MRO — handled by join retrieval
  const wantsPrimaryMroLink =
    q.includes("primary mro") ||
    q.includes("primary mros") ||
    (q.includes("warm") && q.includes("airline"));

  if (filters.minFleetSize != null && filters.warmProspects && wantsPrimaryMroLink) {
    filters.crossLink = "fleet_warm_primary_mro";
    delete filters.entityTypes;
  } else if (filters.minFleetSize != null && filters.warmProspects) {
    // Still treat as cross-link when both signals present
    filters.crossLink = "fleet_warm_primary_mro";
    delete filters.entityTypes;
  } else if (filters.minFleetSize != null) {
    filters.entityTypes = ["AIRLINE"];
  } else if (filters.warmProspects) {
    filters.entityTypes = ["ENGINE_MRO"];
  }

  return filters;
}

export async function retrieveRelevantEntities(
  query: string,
  limit = 8,
  explicitFilters?: SearchFilters,
): Promise<RetrievedHit[]> {
  const filters = { ...inferFiltersFromQuery(query), ...explicitFilters };

  if (filters.crossLink === "fleet_warm_primary_mro" && filters.minFleetSize != null) {
    return retrieveFleetWithWarmPrimaryMro(
      filters.minFleetSize,
      filters.outreachFit ?? ["HOT", "WARM"],
      limit,
    );
  }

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
    conditions.push(
      `("region" ILIKE $${paramIndex} OR "country" ILIKE $${paramIndex})`,
    );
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
    conditions.push(
      `COALESCE((metadata->>'fleetSize')::int, 0) > $${paramIndex}`,
    );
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

/**
 * Multi-hop: airlines above fleet threshold whose Primary MRO / linked engine shop
 * is a WARM or HOT Engine MRO prospect.
 */
async function retrieveFleetWithWarmPrimaryMro(
  minFleetSize: number,
  fits: OutreachFit[],
  limit: number,
): Promise<RetrievedHit[]> {
  const [airlines, warmEngines] = await Promise.all([
    prisma.airline.findMany({
      where: { fleetSize: { gt: minFleetSize } },
      include: {
        primaryMro: {
          include: {
            engineMros: { include: { engineMro: true } },
          },
        },
        engineMros: { include: { engineMro: true } },
      },
      orderBy: { fleetSize: "desc" },
    }),
    prisma.engineMro.findMany({
      where: { outreachFit: { in: fits } },
    }),
  ]);

  const warmIds = new Set(warmEngines.map((e) => e.id));
  const hits: RetrievedHit[] = [];

  for (const airline of airlines) {
    const linkedWarm = new Map<
      string,
      (typeof warmEngines)[number] & { matchReason: string }
    >();

    for (const link of airline.engineMros) {
      if (warmIds.has(link.engineMroId)) {
        linkedWarm.set(link.engineMroId, {
          ...link.engineMro,
          matchReason: "Airline↔Engine MRO link",
        });
      }
    }

    for (const link of airline.primaryMro?.engineMros ?? []) {
      if (warmIds.has(link.engineMroId) && !linkedWarm.has(link.engineMroId)) {
        linkedWarm.set(link.engineMroId, {
          ...link.engineMro,
          matchReason: `Primary MRO ${airline.primaryMro?.name} ↔ warm engine shop`,
        });
      }
    }

    for (const engine of warmEngines) {
      if (
        airline.primaryMroName &&
        namesLikelyMatch(airline.primaryMroName, engine.name) &&
        !linkedWarm.has(engine.id)
      ) {
        linkedWarm.set(engine.id, {
          ...engine,
          matchReason: `Primary MRO name match: ${airline.primaryMroName} ≈ ${engine.name}`,
        });
      }
    }

    if (linkedWarm.size === 0) continue;

    const warmList = Array.from(linkedWarm.values());
    const warmSummary = warmList
      .map((e) => `${e.name} (${e.outreachFit}, ${e.matchReason})`)
      .join("; ");

    hits.push({
      entityType: "AIRLINE",
      entityId: airline.id,
      title: airline.name,
      sourceDataset: airline.sourceDataset,
      distance: 0,
      card: airlineToCard(airline),
      contextBlock: [
        formatAirlineContext(airline),
        `Warm/HOT primary-linked engine MRO(s): ${warmSummary}`,
        `Cross-link query: fleet > ${minFleetSize} AND warm/hot primary MRO relationship`,
      ].join("\n"),
    });

    for (const engine of warmList.slice(0, 1)) {
      hits.push({
        entityType: "ENGINE_MRO",
        entityId: engine.id,
        title: engine.name,
        sourceDataset: engine.sourceDataset,
        distance: 0.01,
        card: engineMroToCard(engine),
        contextBlock: [
          formatEngineContext(engine),
          `Linked airline: ${airline.name} (fleet ${airline.fleetSize})`,
          `Link: ${engine.matchReason}`,
        ].join("\n"),
      });
    }

    if (hits.filter((h) => h.entityType === "AIRLINE").length >= limit) break;
  }

  // Prefer airline rows in the returned window; keep paired engines
  const airlinesOnly = hits
    .filter((h) => h.entityType === "AIRLINE")
    .slice(0, limit);
  const pairedEngines = hits.filter(
    (h) =>
      h.entityType === "ENGINE_MRO" &&
      airlinesOnly.some((a) => h.contextBlock.includes(a.title)),
  );

  return [...airlinesOnly, ...pairedEngines].slice(0, Math.max(limit, limit + 4));
}

async function hydrateHits(rows: SearchDocRow[]): Promise<RetrievedHit[]> {
  const airlineIds = rows
    .filter((r) => r.entityType === "AIRLINE")
    .map((r) => r.entityId);
  const engineIds = rows
    .filter((r) => r.entityType === "ENGINE_MRO")
    .map((r) => r.entityId);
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
      hits.push({
        entityType: "AIRLINE",
        entityId: airline.id,
        title: airline.name,
        sourceDataset: airline.sourceDataset,
        distance: Number(row.distance),
        card: airlineToCard(airline),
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
    `Type: Airline | ID: ${a.id}`,
    `Name: ${a.name}`,
    `Country/Continent: ${a.country ?? "n/a"} / ${a.continent ?? "n/a"}`,
    `Tier: ${a.tier ?? "n/a"} | Fleet: ${a.fleetSize ?? "n/a"} | Airport: ${a.homeAirport ?? "n/a"}`,
    `Primary MRO: ${a.primaryMro?.name ?? a.primaryMroName ?? "n/a"}`,
    `Score: ${a.score}/5 | Source: ${a.sourceDataset}`,
    `Summary: ${(a.aiSummary ?? "").slice(0, 220)}`,
  ].join("\n");
}

function formatEngineContext(engine: EngineContext): string {
  return [
    `Type: Engine MRO | ID: ${engine.id}`,
    `Name: ${engine.name}`,
    `Outreach: ${engine.outreachFit ?? "n/a"} | ${engine.country ?? "n/a"} / ${engine.region ?? "n/a"}`,
    `Engines: ${engine.engineTypes.join(", ") || "n/a"}`,
    `Services: ${(engine.services ?? "n/a").slice(0, 180)}`,
    `Rationale: ${(engine.keyRationale ?? "n/a").slice(0, 220)}`,
    `Score: ${engine.score}/5 | Source: ${engine.sourceDataset}`,
  ].join("\n");
}

function formatMroContext(mro: MroContext): string {
  return [
    `Type: MRO | ID: ${mro.id}`,
    `Name: ${mro.name}`,
    `Location: ${mro.city ?? "n/a"}, ${mro.country ?? "n/a"} | Employees: ${mro.employees ?? "n/a"}`,
    `Facilities: ${(mro.facilities ?? "n/a").slice(0, 140)}`,
    `Notable: ${(mro.notableStat ?? "n/a").slice(0, 160)}`,
    `Customers: ${mro.customerAirlineCount ?? "n/a"} airlines / ${mro.totalCustomerFleet ?? "n/a"} fleet`,
    `Score: ${mro.score}/5 | Source: ${mro.sourceDataset}`,
  ].join("\n");
}

export function answerSkeletonFromHits(
  hits: RetrievedHit[],
  summary = "",
  reasoning = "",
): StructuredAnswer {
  return {
    summary,
    reasoning,
    supportingEntities: hits.slice(0, 8).map((h) => ({
      entityType: h.entityType,
      entityId: h.entityId,
      name: h.title,
      whyRelevant: "Top semantic match for this question.",
    })),
    sources: hits.slice(0, 8).map((h) => ({
      entityType: h.entityType,
      entityId: h.entityId,
      name: h.title,
      sourceDataset: h.sourceDataset,
    })),
    followUps: [
      "Which of these are the warmest prospects?",
      "Filter this list to Europe only.",
      "Show similar companies to the top result.",
    ],
  };
}

/** Stream a ChatGPT-style prose answer; companies/sources come from retrieval hits. */
export async function streamAnswerWithContext(
  query: string,
  hits: RetrievedHit[],
  history: Array<{ role: "user" | "assistant"; content: string }> = [],
  onToken: (token: string) => void,
): Promise<StructuredAnswer> {
  const context = hits.map((h, i) => `[#${i + 1}]\n${h.contextBlock}`).join("\n\n");

  const system = `You are AM Craft's aviation sales intelligence copilot.
Answer ONLY using the provided context records. Never invent companies.
When context includes cross-links (airline ↔ primary MRO ↔ warm engine MRO), explain those relationships clearly.
Write a clear, helpful answer in plain prose (not JSON).
Structure the reply as:
1) A short summary (2-4 sentences)
2) A blank line
3) A brief "Why this matters" section (2-3 sentences)
Keep it concise and sales-useful.`;

  const completion = await getOpenAI().chat.completions.create({
    model: CHAT_MODEL,
    temperature: 0.3,
    max_tokens: 700,
    stream: true,
    messages: [
      { role: "system", content: system },
      ...history.slice(-4),
      {
        role: "user",
        content: `Question: ${query}\n\nContext:\n${context || "No matching records."}`,
      },
    ],
  });

  let full = "";
  for await (const chunk of completion) {
    const token = chunk.choices[0]?.delta?.content ?? "";
    if (!token) continue;
    full += token;
    onToken(token);
  }

  const parts = full
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const summary = parts[0] || full || "No summary generated.";
  const reasoning =
    parts.slice(1).join("\n\n") ||
    "Based on the closest matching records retrieved from AM Craft datasets.";

  return {
    ...answerSkeletonFromHits(hits, summary, reasoning),
    summary,
    reasoning,
  };
}

export async function answerWithContext(
  query: string,
  hits: RetrievedHit[],
  history: Array<{ role: "user" | "assistant"; content: string }> = [],
): Promise<StructuredAnswer> {
  return streamAnswerWithContext(query, hits, history, () => undefined);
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
