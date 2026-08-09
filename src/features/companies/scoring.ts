import type { Airline, EngineMro, Mro, OutreachFit } from "@prisma/client";

export function scoreAirline(input: {
  fleetSize: number | null;
  tier: string | null;
}): { score: number; scoreReason: string } {
  const fleet = input.fleetSize ?? 0;
  let score = 2;
  const reasons: string[] = [];

  if (fleet >= 500) {
    score = 5;
    reasons.push(`Very large fleet (${fleet} aircraft)`);
  } else if (fleet >= 200) {
    score = 4;
    reasons.push(`Large fleet (${fleet} aircraft)`);
  } else if (fleet >= 100) {
    score = 3;
    reasons.push(`Mid-size fleet (${fleet} aircraft)`);
  } else if (fleet >= 60) {
    score = 3;
    reasons.push(`Regional-scale fleet (${fleet} aircraft)`);
  } else {
    score = 2;
    reasons.push(`Smaller fleet (${fleet || "n/a"} aircraft)`);
  }

  if (input.tier?.includes("Tier 1")) {
    score = Math.min(5, score + 1);
    reasons.push("Tier 1 operator");
  }

  return { score: clamp(score), scoreReason: reasons.join(" · ") };
}

export function scoreEngineMro(input: {
  outreachFit: OutreachFit | null;
  tier: string | null;
}): { score: number; scoreReason: string } {
  const reasons: string[] = [];
  let score = 3;

  switch (input.outreachFit) {
    case "HOT":
      score = 5;
      reasons.push("HOT outreach fit");
      break;
    case "WARM":
      score = 4;
      reasons.push("WARM outreach fit");
      break;
    case "COLD":
      score = 2;
      reasons.push("COLD outreach fit");
      break;
    default:
      reasons.push("No outreach classification");
  }

  if (input.tier?.toUpperCase().includes("R1")) {
    score = Math.min(5, score + 1);
    reasons.push("R1 strategic tier");
  }

  return { score: clamp(score), scoreReason: reasons.join(" · ") };
}

export function scoreMro(input: {
  employees: string | null;
  totalCustomerFleet: number | null;
  notableStat: string | null;
}): { score: number; scoreReason: string } {
  const reasons: string[] = [];
  let score = 3;
  const emp = parseEmployeeCount(input.employees);
  const fleet = input.totalCustomerFleet ?? 0;

  if (emp >= 5000 || fleet >= 1500) {
    score = 5;
    reasons.push(
      emp
        ? `Large MRO footprint (~${emp.toLocaleString()} employees)`
        : `Supports ${fleet.toLocaleString()} customer aircraft`,
    );
  } else if (emp >= 1500 || fleet >= 500) {
    score = 4;
    reasons.push(
      emp
        ? `Substantial workforce (~${emp.toLocaleString()})`
        : `Customer fleet of ${fleet.toLocaleString()}`,
    );
  } else if (emp >= 500 || fleet >= 100) {
    score = 3;
    reasons.push("Mid-market MRO scale");
  } else {
    score = 2;
    reasons.push("Smaller MRO footprint");
  }

  const notable = (input.notableStat ?? "").toLowerCase();
  if (
    notable.includes("growth") ||
    notable.includes("+") ||
    notable.includes("expand") ||
    notable.includes("revenue")
  ) {
    score = Math.min(5, score + 1);
    reasons.push("Positive growth / commercial signals");
  }

  return { score: clamp(score), scoreReason: reasons.join(" · ") };
}

export function parseEmployeeCount(value: string | null | undefined): number {
  if (!value) return 0;
  const cleaned = value.replace(/[~+\s,]/g, "");
  const match = cleaned.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

function clamp(score: number): number {
  return Math.max(1, Math.min(5, score));
}

export function toAirlineCapabilities(airline: Pick<Airline, "tier" | "primaryMroName" | "homeAirport">): string[] {
  return [
    airline.tier ? `Fleet ${airline.tier}` : null,
    airline.homeAirport ? `Home base ${airline.homeAirport}` : null,
    airline.primaryMroName ? `Primary MRO ${airline.primaryMroName}` : null,
  ].filter(Boolean) as string[];
}

export function toEngineCapabilities(
  engine: Pick<EngineMro, "services" | "focusCategory" | "engineTypes" | "certifications">,
): string[] {
  const parts = [
    engine.focusCategory,
    ...(engine.engineTypes ?? []),
    engine.services,
    engine.certifications,
  ].filter(Boolean) as string[];
  return parts.slice(0, 8);
}

export function toMroCapabilities(
  mro: Pick<Mro, "facilities" | "notableStat">,
): string[] {
  return [mro.facilities, mro.notableStat].filter(Boolean) as string[];
}

export const KNOWN_ENGINE_TYPES = [
  "LEAP",
  "LEAP-1A",
  "LEAP-1B",
  "CFM56",
  "GEnx",
  "GE90",
  "GP7200",
  "PW1000G",
  "PW1100G",
  "Trent",
  "V2500",
  "CF34",
  "Passport",
] as const;

export function extractEngineTypes(...texts: Array<string | null | undefined>): string[] {
  const blob = texts.filter(Boolean).join(" ").toUpperCase();
  const found = KNOWN_ENGINE_TYPES.filter((engine) => blob.includes(engine.toUpperCase()));
  return Array.from(new Set(found));
}
