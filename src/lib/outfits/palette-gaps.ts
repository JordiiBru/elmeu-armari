import type { Category, GarmentWithColors } from "@/lib/prendas/types";
import type { OwnedPalette } from "./owned-palettes";
import { allOutfitGroupsForGarment } from "./engine";
import { hypothetical, isWearableIn, SHOPPING_CATEGORIES } from "./shopping";

/** Looks shown per kind of piece. */
const LOOKS = 2;

/** One kind of piece that would bring a missing colour into a palette. */
export interface GapFill {
  category: Category;
  /** The best outfits it would make there, the new piece among them. */
  looks: { garments: GarmentWithColors[]; accessories: GarmentWithColors[] }[];
}

/**
 * What to buy for a colour a palette lacks. A piece of clothing counts when
 * a person would wear it in that colour and an outfit with it wears more of
 * the palette than any does today: a piece that only swaps one colour for
 * another fills nothing. An accessory always works, on top of the outfits
 * there already are, so it closes the list and is never an empty answer.
 */
export function fillsFor(entry: OwnedPalette, index: number, pool: GarmentWithColors[]): GapFill[] {
  const { palette, worn } = entry;
  const hex = palette.colores[index];
  const fills: (GapFill & { reach: number })[] = [];
  for (const category of SHOPPING_CATEGORIES) {
    if (!isWearableIn(category, hex)) continue;
    const looks = allOutfitGroupsForGarment(hypothetical(category, hex), pool, [palette])
      .map((group) => {
        const match = group.palettes.find((m) => m.palette.id === palette.id);
        return { garments: group.garments, worn: new Set(match?.colorAssignments.map((a) => a.paletteColorIndex)) };
      })
      .filter((l) => l.worn.has(index) && l.worn.size > worn.length)
      .sort((a, b) => b.worn.size - a.worn.size || a.garments.length - b.garments.length);
    if (looks.length === 0) continue;
    // The second look changes as much as it can from the first.
    const first = new Set(looks[0].garments.map((g) => g.id));
    const shared = (l: (typeof looks)[number]) => l.garments.filter((g) => first.has(g.id)).length;
    const rest = looks.slice(1).filter((l) => l.worn.size === looks[0].worn.size).sort((a, b) => shared(a) - shared(b));
    fills.push({
      category,
      reach: looks[0].worn.size,
      looks: [looks[0], ...rest].slice(0, LOOKS).map((l) => ({ garments: l.garments, accessories: [] })),
    });
  }
  fills.sort((a, b) => b.reach - a.reach);

  const byId = new Map(pool.map((g) => [g.id, g]));
  // A bag stands for any accessory: the drawing needs a kind.
  const accessory = { ...hypothetical("ACCESSORI", hex), subtype: "BOSSA" };
  return [
    ...fills.map(({ category, looks }) => ({ category, looks })),
    {
      category: "ACCESSORI",
      looks: entry.looks
        .filter((l) => l.worn.length === worn.length)
        .slice(0, LOOKS)
        .map((l) => ({ garments: l.ids.map((id) => byId.get(id)!), accessories: [accessory] })),
    },
  ];
}
