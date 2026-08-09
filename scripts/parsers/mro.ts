import { asNumber, asString, dataPath, readSheetRows } from "./shared";

export type MroRow = {
  name: string;
  city: string;
  country: string;
  employees: string;
  facilities: string;
  notableStat: string;
  website: string;
  customerAirlineCount: number | null;
  totalCustomerFleet: number | null;
};

const COUNTRY_REGION: Record<string, string> = {
  Türkiye: "Europe",
  Turkey: "Europe",
  Germany: "Europe",
  France: "Europe",
  "United Kingdom": "Europe",
  UK: "Europe",
  Spain: "Europe",
  Italy: "Europe",
  Netherlands: "Europe",
  Switzerland: "Europe",
  Ireland: "Europe",
  Portugal: "Europe",
  Poland: "Europe",
  UAE: "Middle East",
  "Saudi Arabia": "Middle East",
  Qatar: "Middle East",
  Bahrain: "Middle East",
  "United States": "North America",
  USA: "North America",
  US: "North America",
  Canada: "North America",
  China: "Asia",
  Singapore: "Asia",
  Japan: "Asia",
  "South Korea": "Asia",
  Malaysia: "Asia",
  Indonesia: "Asia",
  India: "Asia",
  Thailand: "Asia",
  Australia: "Oceania",
  Brazil: "South America",
  Mexico: "North America",
};

export function inferRegion(country: string): string | null {
  return COUNTRY_REGION[country] ?? null;
}

export function parseMros(): MroRow[] {
  const rows = readSheetRows(dataPath("AMC MRO.xlsx"), "MRO Overview");
  const headerIdx = rows.findIndex((row) => asString(row[0]) === "MRO Name");
  if (headerIdx < 0) {
    throw new Error("MRO header row not found");
  }

  const out: MroRow[] = [];
  for (const row of rows.slice(headerIdx + 1)) {
    const name = asString(row[0]);
    if (!name) continue;
    out.push({
      name,
      city: asString(row[1]),
      country: asString(row[2]),
      employees: asString(row[3]),
      facilities: asString(row[4]),
      notableStat: asString(row[5]),
      website: asString(row[6]),
      customerAirlineCount: asNumber(row[7]),
      totalCustomerFleet: asNumber(row[8]),
    });
  }
  return out;
}
