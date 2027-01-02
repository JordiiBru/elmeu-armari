import { cache } from "react";
import { findAllGarments } from "@/lib/prendas/service";
import { filterGarments } from "@/lib/prendas/filtering";
import { getCurrentSeason } from "@/lib/prendas/season";
import { EXTRA_CATEGORIES } from "@/lib/prendas/types";
import { ownedPalettes } from "@/lib/outfits/owned-palettes";
import { palettes } from "@/lib/colors";

/** This season's clothes and the palettes they make. What is in the
 * laundry counts: it is still yours, and this is the wardrobe, not today. */
export const loadOwnedPalettes = cache(async (userId: string) => {
  const garments = await findAllGarments(userId);
  const pool = filterGarments(
    garments.filter((g) => !EXTRA_CATEGORIES.has(g.category)),
    { season: getCurrentSeason(), cleanOnly: false },
  );
  return { garments, pool, owned: ownedPalettes(pool, palettes, garments) };
});
