import * as XLSX from "xlsx";
import path from "node:path";

export function readSheetRows(filePath: string, sheetName?: string): unknown[][] {
  const workbook = XLSX.readFile(filePath);
  const name = sheetName ?? workbook.SheetNames[0];
  const sheet = workbook.Sheets[name];
  if (!sheet) {
    throw new Error(`Sheet not found: ${name} in ${filePath}`);
  }
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
}

export function dataPath(filename: string): string {
  return path.join(process.cwd(), "data", filename);
}

export function asString(value: unknown): string {
  if (value == null) return "";
  return String(value).trim();
}

export function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
}

export function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/⭐\s*new\s*/gi, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
