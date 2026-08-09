import { asString, dataPath, readSheetRows } from "./shared";
import type { OutreachFit } from "@prisma/client";

export type EngineMroRow = {
  name: string;
  tier: string;
  outreachFit: OutreachFit | null;
  country: string;
  region: string;
  city: string;
  parentCompany: string;
  focusCategory: string;
  services: string;
  certifications: string;
  keyRationale: string;
  website: string;
  latestUpdate: string;
};

function parseOutreach(value: string): OutreachFit | null {
  const upper = value.toUpperCase();
  if (upper === "HOT" || upper === "WARM" || upper === "COLD") return upper;
  return null;
}

export function parseEngineMros(): EngineMroRow[] {
  const rows = readSheetRows(dataPath("AMC EngineMRO.xlsx"), "Engine MROs");
  const headerIdx = rows.findIndex(
    (row) => asString(row[0]) === "Name" && asString(row[2]) === "Outreach Fit",
  );
  if (headerIdx < 0) {
    throw new Error("Engine MRO header row not found");
  }

  const out: EngineMroRow[] = [];
  for (const row of rows.slice(headerIdx + 1)) {
    const rawName = asString(row[0]);
    if (!rawName || rawName === "Name") continue;
    const name = rawName.replace(/^⭐\s*NEW\s+/i, "").trim();

    out.push({
      name,
      tier: asString(row[1]),
      outreachFit: parseOutreach(asString(row[2])),
      country: asString(row[3]),
      region: asString(row[4]),
      city: asString(row[5]),
      parentCompany: asString(row[6]),
      focusCategory: asString(row[7]),
      services: asString(row[8]),
      certifications: asString(row[9]),
      keyRationale: asString(row[10]),
      website: asString(row[11]),
      latestUpdate: asString(row[12]),
    });
  }
  return out;
}
