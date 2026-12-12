export type Tier = "executive" | "leadership" | "manager" | "ic";

export function inferTier(title: string, depth: number): Tier {
  const t = title.trim();
  if (/^chief\s+.*officer$/i.test(t)) return "executive";
  if (/\b(vp|vice president|director|head)\b/i.test(t)) return "leadership";
  if (/\b(manager|lead)\b/i.test(t)) return "manager";
  if (/,/.test(t)) return "ic";
  // fallback only when the title doesn't match the known vocabulary
  if (depth === 0) return "executive";
  if (depth === 1) return "leadership";
  if (depth <= 3) return "manager";
  return "ic";
}

interface TierStyle {
  width: string;
  avatar: "sm" | "md";
  padding: string;
  name: string;
}

// Seniority shows as size; colour is left to say which department someone is in.
export const TIER_STYLES: Record<Tier, TierStyle> = {
  executive: { width: "w-64", avatar: "md", padding: "p-4", name: "text-lg font-semibold" },
  leadership: { width: "w-56", avatar: "md", padding: "p-3.5", name: "font-semibold" },
  manager: { width: "w-52", avatar: "sm", padding: "p-3", name: "font-medium" },
  ic: { width: "w-48", avatar: "sm", padding: "p-2.5", name: "font-medium" },
};
