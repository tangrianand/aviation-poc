import type { Airline, EngineMro, EntityType, Mro } from "@prisma/client";
import type { EntityCard } from "@/lib/types";

export function airlineToCard(
  airline: Airline & { primaryMro?: { name: string } | null },
): EntityCard {
  return {
    id: airline.id,
    entityType: "AIRLINE",
    name: airline.name,
    website: airline.website,
    country: airline.country,
    region: airline.continent,
    employees: airline.employees,
    capabilities: airline.capabilities,
    customers: airline.customers.length
      ? airline.customers
      : airline.primaryMroName
        ? [`Primary MRO: ${airline.primaryMroName}`]
        : [],
    aiSummary: airline.aiSummary,
    strategicNotes: airline.strategicNotes,
    score: airline.score,
    scoreReason: airline.scoreReason,
    sourceDataset: airline.sourceDataset,
    href: `/airlines/${airline.id}`,
    badges: [
      airline.tier,
      airline.fleetSize != null ? `${airline.fleetSize} aircraft` : null,
    ].filter(Boolean) as string[],
    meta: {
      fleetSize: airline.fleetSize,
      homeAirport: airline.homeAirport,
      primaryMro: airline.primaryMro?.name ?? airline.primaryMroName,
    },
  };
}

export function engineMroToCard(engine: EngineMro): EntityCard {
  return {
    id: engine.id,
    entityType: "ENGINE_MRO",
    name: engine.name,
    website: engine.website,
    country: engine.country,
    region: engine.region,
    employees: engine.employees,
    capabilities: engine.capabilities,
    customers: engine.customers,
    aiSummary: engine.aiSummary,
    strategicNotes: engine.strategicNotes ?? engine.keyRationale,
    score: engine.score,
    scoreReason: engine.scoreReason,
    sourceDataset: engine.sourceDataset,
    href: `/engine-mros/${engine.id}`,
    badges: [
      engine.outreachFit,
      engine.tier,
      ...(engine.engineTypes?.slice(0, 2) ?? []),
    ].filter(Boolean) as string[],
    meta: {
      city: engine.city,
      parentCompany: engine.parentCompany,
      focusCategory: engine.focusCategory,
    },
  };
}

export function mroToCard(mro: Mro): EntityCard {
  return {
    id: mro.id,
    entityType: "MRO",
    name: mro.name,
    website: mro.website,
    country: mro.country,
    region: mro.region,
    employees: mro.employees,
    capabilities: mro.capabilities,
    customers: mro.customers.length
      ? mro.customers
      : [
          mro.customerAirlineCount != null
            ? `${mro.customerAirlineCount} customer airlines`
            : null,
          mro.totalCustomerFleet != null
            ? `${mro.totalCustomerFleet} customer aircraft`
            : null,
        ].filter(Boolean) as string[],
    aiSummary: mro.aiSummary,
    strategicNotes: mro.strategicNotes ?? mro.notableStat,
    score: mro.score,
    scoreReason: mro.scoreReason,
    sourceDataset: mro.sourceDataset,
    href: `/mros/${mro.id}`,
    badges: [
      mro.city,
      mro.totalCustomerFleet != null
        ? `${mro.totalCustomerFleet} acft customers`
        : null,
    ].filter(Boolean) as string[],
    meta: {
      facilities: mro.facilities,
      notableStat: mro.notableStat,
      customerAirlineCount: mro.customerAirlineCount,
      totalCustomerFleet: mro.totalCustomerFleet,
    },
  };
}

export function entityTypeLabel(type: EntityType): string {
  switch (type) {
    case "AIRLINE":
      return "Airline";
    case "ENGINE_MRO":
      return "Engine MRO";
    case "MRO":
      return "MRO";
  }
}

export function ensureWebsite(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}
