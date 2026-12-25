import type { GarmentWithColors, Category, Season } from "./types";
import { CATEGORIES, SUBTYPES_BY_CATEGORY } from "./types";
import { isGarmentInSeason } from "./season";
import { isDirty } from "@/lib/bugaderia/laundry";

export interface GarmentFilters {
  /** `null` is every category. */
  category?: Category | null;
  /** `null` is every season. */
  season?: Season | null;
  cleanOnly?: boolean;
}

/** Narrows a wardrobe, keeping its order. The season rule has no
 * exceptions: shorts used to stay visible all year, and read as a filter
 * that did not work. */
export function filterGarments(
  garments: GarmentWithColors[],
  { category = null, season = null, cleanOnly = false }: GarmentFilters,
): GarmentWithColors[] {
  return garments.filter(
    (g) =>
      (category === null || g.category === category) &&
      (season === null || isGarmentInSeason(g, season)) &&
      (!cleanOnly || !isDirty(g)),
  );
}

/**
 * Wardrobe order: by category first, then by subtype, both in the order
 * the domain declares them rather than alphabetically — a rail goes
 * jerseis, samarretes, pantalons, not a dictionary. Creation date breaks
 * ties so the sequence never shuffles between renders.
 *
 * The laundry screen lives off this: a grid of thirty pieces in
 * insertion order is a pile, and a pile is what you are trying to sort
 * out when you open /bugaderia.
 */
export function sortByWardrobeOrder(garments: GarmentWithColors[]): GarmentWithColors[] {
  const categoryRank = new Map(CATEGORIES.map((c, i) => [c, i]));
  const subtypeRank = (g: GarmentWithColors): number => {
    if (!g.subtype) return -1;
    const i = SUBTYPES_BY_CATEGORY[g.category].indexOf(g.subtype);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };

  return [...garments].sort((a, b) => {
    const byCategory = (categoryRank.get(a.category) ?? 0) - (categoryRank.get(b.category) ?? 0);
    if (byCategory !== 0) return byCategory;
    const bySubtype = subtypeRank(a) - subtypeRank(b);
    if (bySubtype !== 0) return bySubtype;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });
}
