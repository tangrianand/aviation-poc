import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  airlineToCard,
  engineMroToCard,
  mroToCard,
} from "@/features/companies/mappers";
import type { EntityCard } from "@/lib/types";

const LIST_REVALIDATE_SECONDS = 120;
export const AIRLINES_PAGE_SIZE = 12;

const airlineListSelect = {
  id: true,
  name: true,
  website: true,
  country: true,
  continent: true,
  employees: true,
  capabilities: true,
  customers: true,
  aiSummary: true,
  strategicNotes: true,
  score: true,
  scoreReason: true,
  sourceDataset: true,
  tier: true,
  fleetSize: true,
  homeAirport: true,
  primaryMroName: true,
  mroLocation: true,
  primaryMroId: true,
  createdAt: true,
  updatedAt: true,
} as const;

async function fetchAirlineCardsPage(page: number): Promise<{
  items: EntityCard[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const safePage = Math.max(1, page);
  const skip = (safePage - 1) * AIRLINES_PAGE_SIZE;

  const [total, airlines] = await Promise.all([
    prisma.airline.count(),
    prisma.airline.findMany({
      orderBy: [{ fleetSize: "desc" }, { name: "asc" }],
      select: airlineListSelect,
      skip,
      take: AIRLINES_PAGE_SIZE,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / AIRLINES_PAGE_SIZE));

  return {
    items: airlines.map((a) => airlineToCard(a)),
    total,
    page: Math.min(safePage, totalPages),
    pageSize: AIRLINES_PAGE_SIZE,
    totalPages,
  };
}

async function fetchMroCards(): Promise<EntityCard[]> {
  const mros = await prisma.mro.findMany({
    orderBy: [{ totalCustomerFleet: "desc" }, { name: "asc" }],
  });
  return mros.map(mroToCard);
}

async function fetchEngineMroCards(): Promise<EntityCard[]> {
  const engines = await prisma.engineMro.findMany({
    orderBy: [{ score: "desc" }, { name: "asc" }],
  });
  return engines.map(engineMroToCard);
}

export async function listAirlineCardsPage(page: number) {
  const safePage = Math.max(1, Math.floor(page) || 1);
  return unstable_cache(
    () => fetchAirlineCardsPage(safePage),
    ["list-airline-cards-page", String(safePage)],
    { revalidate: LIST_REVALIDATE_SECONDS },
  )();
}

export const listMroCards = unstable_cache(
  fetchMroCards,
  ["list-mro-cards"],
  { revalidate: LIST_REVALIDATE_SECONDS },
);

export const listEngineMroCards = unstable_cache(
  fetchEngineMroCards,
  ["list-engine-mro-cards"],
  { revalidate: LIST_REVALIDATE_SECONDS },
);

export async function getAirlineDetail(id: string) {
  return prisma.airline.findUnique({
    where: { id },
    include: {
      primaryMro: true,
      engineMros: { include: { engineMro: true } },
    },
  });
}

export async function getMroDetail(id: string) {
  return prisma.mro.findUnique({
    where: { id },
    include: {
      airlines: { orderBy: { fleetSize: "desc" }, take: 12 },
      engineMros: { include: { engineMro: true } },
    },
  });
}

export async function getEngineMroDetail(id: string) {
  return prisma.engineMro.findUnique({
    where: { id },
    include: {
      airlines: { include: { airline: true }, take: 12 },
      mros: { include: { mro: true } },
    },
  });
}
