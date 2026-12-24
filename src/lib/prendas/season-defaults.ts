import { SEASONS, lengthRequired } from "./types";
import type { Category, GarmentWithColors, Season } from "./types";

/** What a past piece says about the seasons of the next one like it. */
export interface SeasonPrecedent {
  category: Category;
  subtype: string | null;
  length: string | null;
  seasons: Season[];
}

export function toSeasonPrecedents(garments: GarmentWithColors[]): SeasonPrecedent[] {
  return garments.map((g) => ({
    category: g.category,
    subtype: g.subtype,
    length: g.length,
    seasons: g.seasons.map((s) => s.season),
  }));
}

const BY_CATEGORY: Record<Category, Season[]> = {
  OUTERWEAR: ["AUTUMN", "WINTER"],
  SWEATER: ["SPRING", "AUTUMN", "WINTER"],
  SHIRT: ["ALL_YEAR"],
  PANTS: ["ALL_YEAR"],
  SHOES: ["ALL_YEAR"],
  ACCESSORI: ["ALL_YEAR"],
};

// Only the types that leave their category's default.
const BY_SUBTYPE: Record<string, Season[]> = {
  BLAZER: ["SPRING", "AUTUMN"],
  BOMBER: ["SPRING", "AUTUMN"],
  DENIM_JACKET: ["SPRING", "AUTUMN"],
  TRENCH: ["SPRING", "AUTUMN"],
  WINDBREAKER: ["SPRING", "AUTUMN"],
  TANK: ["SUMMER"],
  BOTA: ["AUTUMN", "WINTER"],
  SANDALIA: ["SUMMER"],
  ESPADRILLE: ["SUMMER"],
  FLIP_FLOP: ["SUMMER"],
  BUFANDA: ["AUTUMN", "WINTER"],
  GLOVES: ["AUTUMN", "WINTER"],
  BEANIE: ["AUTUMN", "WINTER"],
};

/**
 * The seasons to tick before the person does: what they chose most often
 * for the same kind of piece, or a fixed default for the first one. A
 * suggestion, always on screen, never applied behind their back. Empty
 * until the piece is described enough to say anything.
 */
export function suggestSeasons(
  precedents: SeasonPrecedent[],
  piece: { category: Category | ""; subtype: string; length: string },
): Season[] {
  const { category, subtype, length } = piece;
  if (!category || !subtype) return [];
  if (lengthRequired(category) && !length) return [];

  // Length only tells shorts from trousers; a sleeve nobody filled in must
  // not hide the other tees.
  const alike = precedents.filter(
    (p) =>
      p.category === category &&
      p.subtype === subtype &&
      p.seasons.length > 0 &&
      (!lengthRequired(category) || p.length === length),
  );
  const votes = new Map<string, { seasons: Season[]; count: number }>();
  for (const { seasons } of alike) {
    const key = [...seasons].sort().join();
    const vote = votes.get(key);
    if (vote) vote.count++;
    else votes.set(key, { seasons, count: 1 });
  }
  // Precedents come newest first, so a tie goes to the latest choice.
  let best: { seasons: Season[]; count: number } | null = null;
  for (const vote of votes.values()) if (!best || vote.count > best.count) best = vote;
  if (best) return best.seasons;

  if (category === "PANTS" && length === "SHORT") return ["SUMMER"];
  return BY_SUBTYPE[subtype] ?? BY_CATEGORY[category];
}

/** One tap on a season. "All year" stands for the four, so taking one off
 * it leaves the other three, and adding the fourth makes it all year. */
export function toggleSeason(current: Season[], season: Season): Season[] {
  const allYear = current.includes("ALL_YEAR");
  if (season === "ALL_YEAR") return allYear ? [] : ["ALL_YEAR"];
  const four = SEASONS.filter((s) => s !== "ALL_YEAR");
  const on = four.filter((s) => (allYear || current.includes(s)) !== (s === season));
  return on.length === four.length ? ["ALL_YEAR"] : on;
}
