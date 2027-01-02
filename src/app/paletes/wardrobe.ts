import { cache } from "react";
import { findAllGarments } from "@/lib/prendas/service";
import { EXTRA_CATEGORIES } from "@/lib/prendas/types";
import { ownedPalettes } from "@/lib/outfits/owned-palettes";
import { palettes } from "@/lib/colors";

/** The clothes and the palettes they make. Every season and the laundry
 * count: this is what you own, not what you can wear today. */
export const loadOwnedPalettes = cache(async (userId: string) => {
  const garments = await findAllGarments(userId);
  const pool = garments.filter((g) => !EXTRA_CATEGORIES.has(g.category));
  return { garments, pool, owned: ownedPalettes(pool, palettes, garments) };
});
