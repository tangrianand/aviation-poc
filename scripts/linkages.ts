import { normalizeName } from "./parsers/shared";

const ALIASES: Record<string, string> = {
  "turkish technic": "turkish technic",
  "lufthansa technik": "lufthansa technik",
  "afi klm e m": "afi klm e m",
  "afi klm em": "afi klm e m",
  "sr technics": "sr technics switzerland ltd",
  "haeco": "haeco",
  "gmf aeroasia": "gmf aeroasia",
  "etihad engineering": "etihad engineering",
  "saudia technic": "saudia technic",
  "standard aero": "standardaero",
  "standardaero": "standardaero",
};

export function canonicalKey(name: string): string {
  const normalized = normalizeName(name);
  return ALIASES[normalized] ?? normalized;
}

export function namesLikelyMatch(a: string, b: string): boolean {
  const na = canonicalKey(a);
  const nb = canonicalKey(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const aTokens = new Set(na.split(" ").filter((t) => t.length > 2));
  const bTokens = nb.split(" ").filter((t) => t.length > 2);
  const overlap = bTokens.filter((t) => aTokens.has(t)).length;
  return overlap >= 2;
}
