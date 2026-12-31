import type { GarmentWithColors } from "@/lib/prendas/types";

/**
 * Tops worn one over another. In its own module, with no engine behind
 * it, because every card that draws an outfit needs the order and none
 * of them needs the colour search.
 */

type Kind = Pick<GarmentWithColors, "category" | "subtype">;

/**
 * How far out a top is worn: a tee, polo, tank or henley under a shirt,
 * a shirt under an overshirt, everything under a sweater. `null` for
 * anything that is not a top.
 */
export function layerOf(g: Kind): number | null {
  if (g.category === "SWEATER") return 3;
  if (g.category !== "SHIRT") return null;
  if (g.subtype === "OVERSHIRT") return 2;
  if (g.subtype === "CAMISA") return 1;
  return 0;
}

/** Whether two tops can be worn one over the other: two of one layer (two
 * tees, two shirts) cannot. */
export function canLayer(a: Kind, b: Kind): boolean {
  return layerOf(a) !== layerOf(b);
}

/** The tops of an outfit in their two boxes: what is worn against the
 * body in `top`, what goes over it in `layer`, beside the coat. Outfits
 * do not record which box a piece was in, so it is read from the pieces. */
export function splitTops<T extends Kind>(garments: T[]): { top?: T; layer?: T } {
  const tops = garments
    .filter((g) => layerOf(g) !== null)
    .sort((a, b) => layerOf(a)! - layerOf(b)!);
  return { top: tops[0], layer: tops.length > 1 ? tops[tops.length - 1] : undefined };
}
