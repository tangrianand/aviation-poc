import type { EntityType, OutreachFit } from "@prisma/client";

export type EntityCard = {
  id: string;
  entityType: EntityType;
  name: string;
  website: string | null;
  country: string | null;
  region: string | null;
  employees: string | null;
  capabilities: string[];
  customers: string[];
  aiSummary: string | null;
  strategicNotes: string | null;
  score: number;
  scoreReason: string | null;
  sourceDataset: string;
  href: string;
  badges: string[];
  meta: Record<string, string | number | null | undefined>;
};

export type StructuredAnswer = {
  summary: string;
  reasoning: string;
  supportingEntities: Array<{
    entityType: EntityType;
    entityId: string;
    name: string;
    whyRelevant: string;
  }>;
  sources: Array<{
    entityType: EntityType;
    entityId: string;
    name: string;
    sourceDataset: string;
  }>;
  followUps: string[];
};

export type SearchFilters = {
  entityTypes?: EntityType[];
  region?: string;
  country?: string;
  minFleetSize?: number;
  outreachFit?: OutreachFit[];
  engineType?: string;
  warmProspects?: boolean;
  /** Structured multi-hop retrieval across domain tables */
  crossLink?: "fleet_warm_primary_mro";
};

export const EXAMPLE_PROMPTS = [
  "Which airlines operate more than 200 aircraft?",
  "Which engine MROs support LEAP engines?",
  "Find companies in Europe.",
  "Show warm prospects.",
  "Find similar companies to Turkish Technic.",
  "Which airlines operate more than 100 aircraft and have a warm prospect as primary MRO?",
] as const;
