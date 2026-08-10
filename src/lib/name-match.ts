export function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/⭐\s*new\s*/gi, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const ALIASES: Record<string, string> = {
  "turkish technic": "turkish technic",
  "lufthansa technik": "lufthansa technik",
  "lufthansa technik engine services": "lufthansa technik",
  "afi klm e m": "afi klm e m",
  "afi klm em": "afi klm e m",
  "sr technics": "sr technics switzerland ltd",
  haeco: "haeco",
  "gmf aeroasia": "gmf aeroasia",
  "etihad engineering": "etihad engineering",
  "saudia technic": "saudia technic",
  "standard aero": "standardaero",
  standardaero: "standardaero",
  "st engineering": "st engineering",
  "st engineering aerospace": "st engineering",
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
