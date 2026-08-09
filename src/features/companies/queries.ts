import { prisma } from "@/lib/prisma";
import {
  airlineToCard,
  engineMroToCard,
  mroToCard,
} from "@/features/companies/mappers";

export async function listAirlineCards() {
  const airlines = await prisma.airline.findMany({
    orderBy: [{ fleetSize: "desc" }, { name: "asc" }],
    include: { primaryMro: true },
  });
  return airlines.map(airlineToCard);
}

export async function listMroCards() {
  const mros = await prisma.mro.findMany({
    orderBy: [{ totalCustomerFleet: "desc" }, { name: "asc" }],
  });
  return mros.map(mroToCard);
}

export async function listEngineMroCards() {
  const engines = await prisma.engineMro.findMany({
    orderBy: [{ score: "desc" }, { name: "asc" }],
  });
  return engines.map(engineMroToCard);
}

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
