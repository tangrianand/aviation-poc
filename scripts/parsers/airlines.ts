import {
  asNumber,
  asString,
  dataPath,
  readSheetRows,
} from "./shared";

export type AirlineRow = {
  continent: string;
  country: string;
  tier: string;
  name: string;
  fleetSize: number | null;
  homeAirport: string;
  primaryMroName: string;
  mroLocation: string;
};

export function parseAirlines(): AirlineRow[] {
  const rows = readSheetRows(dataPath("AMC Airlines.xlsx"), "Global Fleet Report");
  const headerIdx = rows.findIndex(
    (row) => asString(row[0]) === "Continent" && asString(row[3]) === "Airline",
  );
  if (headerIdx < 0) {
    throw new Error("Airlines header row not found");
  }

  const out: AirlineRow[] = [];
  for (const row of rows.slice(headerIdx + 1)) {
    const continent = asString(row[0]);
    const name = asString(row[3]);
    if (!name) continue;
    if (continent.includes("TIER") || continent.startsWith("★")) continue;
    if (continent === "Continent") continue;

    out.push({
      continent,
      country: asString(row[1]),
      tier: asString(row[2]),
      name,
      fleetSize: asNumber(row[4]),
      homeAirport: asString(row[5]),
      primaryMroName: asString(row[6]),
      mroLocation: asString(row[7]),
    });
  }
  return out;
}
