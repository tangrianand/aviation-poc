import "dotenv/config";
import { PrismaClient, type EntityType, type Prisma } from "@prisma/client";
import { createEmbedding, embeddingToSql } from "../src/lib/openai";
import {
  extractEngineTypes,
  scoreAirline,
  scoreEngineMro,
  scoreMro,
  toAirlineCapabilities,
  toEngineCapabilities,
  toMroCapabilities,
} from "../src/features/companies/scoring";
import { ensureWebsite } from "../src/features/companies/mappers";
import { parseAirlines } from "./parsers/airlines";
import { parseEngineMros } from "./parsers/engine-mro";
import { inferRegion, parseMros } from "./parsers/mro";
import { namesLikelyMatch } from "./linkages";

const prisma = new PrismaClient();

async function main() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is required to generate embeddings");
  }

  console.log("Parsing Excel workbooks…");
  const airlineRows = parseAirlines();
  const engineRows = parseEngineMros();
  const mroRows = parseMros();
  console.log(
    `Parsed ${airlineRows.length} airlines, ${engineRows.length} engine MROs, ${mroRows.length} MROs`,
  );

  console.log("Upserting MROs…");
  for (const row of mroRows) {
    const scored = scoreMro(row);
    const capabilities = toMroCapabilities(row);
    const customers = [
      row.customerAirlineCount != null
        ? `${row.customerAirlineCount} customer airlines`
        : null,
      row.totalCustomerFleet != null
        ? `${row.totalCustomerFleet} aircraft in customer fleets`
        : null,
    ].filter(Boolean) as string[];

    await prisma.mro.upsert({
      where: { name: row.name },
      create: {
        name: row.name,
        city: row.city || null,
        country: row.country || null,
        region: inferRegion(row.country),
        employees: row.employees || null,
        facilities: row.facilities || null,
        notableStat: row.notableStat || null,
        website: ensureWebsite(row.website),
        customerAirlineCount: row.customerAirlineCount,
        totalCustomerFleet: row.totalCustomerFleet,
        capabilities,
        customers,
        aiSummary: `${row.name} is an MRO based in ${row.city || row.country || "n/a"}. ${row.notableStat || ""}`.trim(),
        strategicNotes: row.notableStat || null,
        score: scored.score,
        scoreReason: scored.scoreReason,
      },
      update: {
        city: row.city || null,
        country: row.country || null,
        region: inferRegion(row.country),
        employees: row.employees || null,
        facilities: row.facilities || null,
        notableStat: row.notableStat || null,
        website: ensureWebsite(row.website),
        customerAirlineCount: row.customerAirlineCount,
        totalCustomerFleet: row.totalCustomerFleet,
        capabilities,
        customers,
        aiSummary: `${row.name} is an MRO based in ${row.city || row.country || "n/a"}. ${row.notableStat || ""}`.trim(),
        strategicNotes: row.notableStat || null,
        score: scored.score,
        scoreReason: scored.scoreReason,
      },
    });
  }

  console.log("Upserting Engine MROs…");
  for (const row of engineRows) {
    const scored = scoreEngineMro(row);
    const engineTypes = extractEngineTypes(row.services, row.keyRationale, row.focusCategory);
    const capabilities = toEngineCapabilities({
      services: row.services,
      focusCategory: row.focusCategory,
      engineTypes,
      certifications: row.certifications,
    });

    await prisma.engineMro.upsert({
      where: { name: row.name },
      create: {
        name: row.name,
        tier: row.tier || null,
        outreachFit: row.outreachFit,
        country: row.country || null,
        region: row.region || null,
        city: row.city || null,
        parentCompany: row.parentCompany || null,
        focusCategory: row.focusCategory || null,
        services: row.services || null,
        certifications: row.certifications || null,
        keyRationale: row.keyRationale || null,
        website: ensureWebsite(row.website),
        latestUpdate: row.latestUpdate || null,
        engineTypes,
        capabilities,
        aiSummary: `${row.name} (${row.focusCategory || "Engine MRO"}) — ${row.services || row.keyRationale || ""}`.slice(0, 500),
        strategicNotes: row.keyRationale || null,
        score: scored.score,
        scoreReason: scored.scoreReason,
      },
      update: {
        tier: row.tier || null,
        outreachFit: row.outreachFit,
        country: row.country || null,
        region: row.region || null,
        city: row.city || null,
        parentCompany: row.parentCompany || null,
        focusCategory: row.focusCategory || null,
        services: row.services || null,
        certifications: row.certifications || null,
        keyRationale: row.keyRationale || null,
        website: ensureWebsite(row.website),
        latestUpdate: row.latestUpdate || null,
        engineTypes,
        capabilities,
        aiSummary: `${row.name} (${row.focusCategory || "Engine MRO"}) — ${row.services || row.keyRationale || ""}`.slice(0, 500),
        strategicNotes: row.keyRationale || null,
        score: scored.score,
        scoreReason: scored.scoreReason,
      },
    });
  }

  const mros = await prisma.mro.findMany();
  const engines = await prisma.engineMro.findMany();

  console.log("Upserting Airlines + primary MRO links…");
  for (const row of airlineRows) {
    const scored = scoreAirline(row);
    const capabilities = toAirlineCapabilities(row);
    const matchedMro = mros.find((m) => namesLikelyMatch(m.name, row.primaryMroName));

    await prisma.airline.upsert({
      where: { name: row.name },
      create: {
        name: row.name,
        continent: row.continent || null,
        country: row.country || null,
        tier: row.tier || null,
        fleetSize: row.fleetSize,
        homeAirport: row.homeAirport || null,
        primaryMroName: row.primaryMroName || null,
        mroLocation: row.mroLocation || null,
        primaryMroId: matchedMro?.id ?? null,
        capabilities,
        customers: row.primaryMroName ? [`Primary MRO: ${row.primaryMroName}`] : [],
        aiSummary: `${row.name} operates ${row.fleetSize ?? "n/a"} aircraft from ${row.homeAirport || row.country || "n/a"} (${row.tier || "unspecified tier"}).`,
        strategicNotes: row.primaryMroName
          ? `Primary MRO relationship: ${row.primaryMroName}${row.mroLocation ? ` (${row.mroLocation})` : ""}${matchedMro ? "" : " — unmatched in MRO dataset"}`
          : null,
        score: scored.score,
        scoreReason: scored.scoreReason,
      },
      update: {
        continent: row.continent || null,
        country: row.country || null,
        tier: row.tier || null,
        fleetSize: row.fleetSize,
        homeAirport: row.homeAirport || null,
        primaryMroName: row.primaryMroName || null,
        mroLocation: row.mroLocation || null,
        primaryMroId: matchedMro?.id ?? null,
        capabilities,
        customers: row.primaryMroName ? [`Primary MRO: ${row.primaryMroName}`] : [],
        aiSummary: `${row.name} operates ${row.fleetSize ?? "n/a"} aircraft from ${row.homeAirport || row.country || "n/a"} (${row.tier || "unspecified tier"}).`,
        strategicNotes: row.primaryMroName
          ? `Primary MRO relationship: ${row.primaryMroName}${row.mroLocation ? ` (${row.mroLocation})` : ""}${matchedMro ? "" : " — unmatched in MRO dataset"}`
          : null,
        score: scored.score,
        scoreReason: scored.scoreReason,
      },
    });
  }

  console.log("Resolving MRO ↔ Engine MRO and Airline ↔ Engine MRO links…");
  await prisma.mroEngineMro.deleteMany();
  await prisma.airlineEngineMro.deleteMany();

  for (const mro of mros) {
    for (const engine of engines) {
      if (
        namesLikelyMatch(mro.name, engine.name) ||
        (engine.parentCompany && namesLikelyMatch(mro.name, engine.parentCompany))
      ) {
        await prisma.mroEngineMro.create({
          data: { mroId: mro.id, engineMroId: engine.id },
        });
      }
    }
  }

  const airlines = await prisma.airline.findMany();
  for (const airline of airlines) {
    if (!airline.primaryMroName) continue;
    for (const engine of engines) {
      if (namesLikelyMatch(airline.primaryMroName, engine.name)) {
        await prisma.airlineEngineMro.create({
          data: { airlineId: airline.id, engineMroId: engine.id },
        });
      }
    }
  }

  console.log("Rebuilding search index + embeddings…");
  await rebuildSearchIndex();
  console.log("Import complete.");
}

async function rebuildSearchIndex() {
  const [airlines, engines, mros] = await Promise.all([
    prisma.airline.findMany({ include: { primaryMro: true } }),
    prisma.engineMro.findMany(),
    prisma.mro.findMany(),
  ]);

  type Doc = {
    entityType: EntityType;
    entityId: string;
    title: string;
    subtitle: string | null;
    country: string | null;
    region: string | null;
    searchText: string;
    metadata: Prisma.InputJsonValue;
  };

  const docs: Doc[] = [
    ...airlines.map((a) => ({
      entityType: "AIRLINE" as const,
      entityId: a.id,
      title: a.name,
      subtitle: a.tier,
      country: a.country,
      region: a.continent,
      searchText: [
        a.name,
        "airline",
        a.country,
        a.continent,
        a.tier,
        a.fleetSize != null ? `${a.fleetSize} aircraft fleet` : "",
        a.homeAirport,
        a.primaryMroName,
        a.mroLocation,
        a.aiSummary,
        a.strategicNotes,
        ...a.capabilities,
      ]
        .filter(Boolean)
        .join(" | "),
      metadata: {
        fleetSize: a.fleetSize,
        score: a.score,
        primaryMroId: a.primaryMroId,
        sourceDataset: a.sourceDataset,
      },
    })),
    ...engines.map((e) => ({
      entityType: "ENGINE_MRO" as const,
      entityId: e.id,
      title: e.name,
      subtitle: e.outreachFit,
      country: e.country,
      region: e.region,
      searchText: [
        e.name,
        "engine mro",
        e.country,
        e.region,
        e.city,
        e.tier,
        e.outreachFit,
        e.parentCompany,
        e.focusCategory,
        e.services,
        e.certifications,
        e.keyRationale,
        e.aiSummary,
        ...e.engineTypes,
        ...e.capabilities,
      ]
        .filter(Boolean)
        .join(" | "),
      metadata: {
        outreachFit: e.outreachFit,
        engineTypes: e.engineTypes,
        score: e.score,
        sourceDataset: e.sourceDataset,
      },
    })),
    ...mros.map((m) => ({
      entityType: "MRO" as const,
      entityId: m.id,
      title: m.name,
      subtitle: m.city,
      country: m.country,
      region: m.region,
      searchText: [
        m.name,
        "mro",
        m.city,
        m.country,
        m.region,
        m.employees,
        m.facilities,
        m.notableStat,
        m.aiSummary,
        m.strategicNotes,
        ...m.capabilities,
        ...m.customers,
      ]
        .filter(Boolean)
        .join(" | "),
      metadata: {
        score: m.score,
        totalCustomerFleet: m.totalCustomerFleet,
        customerAirlineCount: m.customerAirlineCount,
        sourceDataset: m.sourceDataset,
      },
    })),
  ];

  for (const doc of docs) {
    const embedding = await createEmbedding(doc.searchText);
    const existing = await prisma.searchDocument.findUnique({
      where: {
        entityType_entityId: {
          entityType: doc.entityType,
          entityId: doc.entityId,
        },
      },
      select: { id: true },
    });

    let id = existing?.id;
    if (!id) {
      const created = await prisma.searchDocument.create({
        data: {
          entityType: doc.entityType,
          entityId: doc.entityId,
          title: doc.title,
          subtitle: doc.subtitle,
          country: doc.country,
          region: doc.region,
          searchText: doc.searchText,
          metadata: doc.metadata,
        },
      });
      id = created.id;
    } else {
      await prisma.searchDocument.update({
        where: { id },
        data: {
          title: doc.title,
          subtitle: doc.subtitle,
          country: doc.country,
          region: doc.region,
          searchText: doc.searchText,
          metadata: doc.metadata,
        },
      });
    }

    await prisma.$executeRawUnsafe(
      `UPDATE "SearchDocument" SET embedding = $1::vector WHERE id = $2`,
      embeddingToSql(embedding),
      id,
    );
    process.stdout.write(".");
  }
  process.stdout.write("\n");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
