import type { GarmentWithColors } from "@/lib/prendas/types";
import type { SanzoPalette } from "./types";
import { allOutfitGroupsForGarment, candidatesFor } from "./engine";

/**
 * The palettes a wardrobe can already wear, and the outfits behind each.
 *
 * The looks come from the engine, never from a second colour search:
 * `allOutfitGroupsForGarment` over every pair of trousers, because every
 * look has exactly one, deduplicated by pieces. `generateOutfitGroups`
 * cannot feed this: it keeps 60 looks and, on a real wardrobe, 56 of them
 * sat on two palettes.
 */
export interface Look {
  /** The clothes, in the engine's order (tops, trousers, shoes). */
  ids: string[];
  /** Which of the palette's colours the clothes wear, by position. */
  worn: number[];
}

export interface OwnedPalette {
  palette: SanzoPalette;
  /** The colours of the look that wears most of them. */
  worn: number[];
  /** True when one look wears every colour. */
  complete: boolean;
  /** Colours no piece of the wardrobe has: what is left to buy. */
  missing: number[];
  /** Colours no look wears but some piece has: a coat, an accessory,
   * something from another season. */
  elsewhere: { index: number; ids: string[] }[];
  /** Most varied first, see `varied`. */
  looks: Look[];
}

const piecesKey = (look: Look) => [...look.ids].sort().join(",");

/**
 * Looks ordered so that the first ones are as different as they can be: a
 * palette of 285 looks is 22 pieces shuffled, and in any plain order the
 * first ten are one outfit with ten shirts. Each next look is the one
 * whose pieces have been shown least so far; among equals, the one that
 * wears more of the palette.
 */
export function varied(looks: Look[]): Look[] {
  const left = [...looks].sort(
    (a, b) => b.worn.length - a.worn.length || (piecesKey(a) < piecesKey(b) ? -1 : 1),
  );
  const shown = new Map<string, number>();
  const out: Look[] = [];
  while (left.length > 0) {
    let best = 0;
    let bestUse = Infinity;
    for (let i = 0; i < left.length && bestUse > 0; i++) {
      const use = left[i].ids.reduce((n, id) => n + (shown.get(id) ?? 0), 0);
      if (use < bestUse) {
        best = i;
        bestUse = use;
      }
    }
    const [look] = left.splice(best, 1);
    for (const id of look.ids) shown.set(id, (shown.get(id) ?? 0) + 1);
    out.push(look);
  }
  return out;
}

/** Whether a piece has a colour, read the way the engine reads it. */
function hasColour(garment: GarmentWithColors, hex: string): boolean {
  const target = hex.toLowerCase();
  return garment.colors.some((c) =>
    candidatesFor(c.hex).some((r) => r.canonical.hex.toLowerCase() === target),
  );
}

/** Each look sits under the one palette the engine leads with, so none is
 * counted twice. Palettes with nothing missing first, then the closest.
 * `wardrobe` is everything owned, whatever its season or category: a colour
 * you have in a coat is not one to go and buy. */
export function ownedPalettes(
  pool: GarmentWithColors[],
  palettes: SanzoPalette[],
  wardrobe: GarmentWithColors[] = pool,
): OwnedPalette[] {
  const seen = new Set<string>();
  const byPalette = new Map<number, Look[]>();
  for (const pants of pool) {
    if (pants.category !== "PANTS") continue;
    for (const group of allOutfitGroupsForGarment(pants, pool, palettes)) {
      const lead = group.palettes[0];
      if (!lead) continue;
      const worn = [...new Set(lead.colorAssignments.map((a) => a.paletteColorIndex))].sort((a, b) => a - b);
      const look = { ids: group.garments.map((g) => g.id), worn };
      const key = piecesKey(look);
      if (seen.has(key)) continue;
      seen.add(key);
      byPalette.set(lead.palette.id, [...(byPalette.get(lead.palette.id) ?? []), look]);
    }
  }
  return palettes
    .flatMap((palette) => {
      const looks = byPalette.get(palette.id);
      if (!looks) return [];
      const ordered = varied(looks);
      const worn = ordered[0].worn;
      const unworn = palette.colores.flatMap((hex, index) =>
        worn.includes(index) ? [] : [{ index, ids: wardrobe.filter((g) => hasColour(g, hex)).map((g) => g.id) }],
      );
      return [
        {
          palette,
          worn,
          complete: unworn.length === 0,
          missing: unworn.filter((u) => u.ids.length === 0).map((u) => u.index),
          elsewhere: unworn.filter((u) => u.ids.length > 0),
          looks: ordered,
        },
      ];
    })
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        Number(b.complete) - Number(a.complete) ||
        b.worn.length - a.worn.length ||
        a.palette.id - b.palette.id,
    );
}
