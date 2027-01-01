import type { GarmentWithColors } from "@/lib/prendas/types";

/**
 * Tops worn one over another. In its own module, with no engine behind
 * it, because every card that draws an outfit needs the order and none
 * of them needs the colour search.
 */

type Kind = Pick<GarmentWithColors, "category" | "subtype">;

/**
 * How far out a top is worn: a tee or tank under a polo or henley, those
 * under a shirt, a shirt under an overshirt, everything under a sweater.
 * `null` for anything that is not a top.
 */
export function layerOf(g: Kind): number | null {
  if (g.category === "SWEATER") return 4;
  if (g.category !== "SHIRT") return null;
  if (g.subtype === "OVERSHIRT") return 3;
  if (g.subtype === "CAMISA") return 2;
  if (g.subtype === "POLO" || g.subtype === "HENLEY") return 1;
  return 0;
}

/** Whether a top can be worn under another one: tees and shirts only, never
 * a sweater or an overshirt. */
export function isUnderLayer(g: Kind): boolean {
  const layer = layerOf(g);
  return layer !== null && layer <= 2;
}

/** The tops of an outfit in their two boxes: what is seen, on the outside,
 * in `top`, and what is worn under it in `layer`. Outfits do not record
 * which box a piece was in, so it is read from the pieces. */
export function splitTops<T extends Kind>(garments: T[]): { top?: T; layer?: T } {
  const tops = garments
    .filter((g) => layerOf(g) !== null)
    .sort((a, b) => layerOf(b)! - layerOf(a)!);
  return { top: tops[0], layer: tops.length > 1 ? tops[tops.length - 1] : undefined };
}
