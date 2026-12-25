import type { GarmentWithColors } from "@/lib/prendas/types";

/**
 * Tops worn one over another, and the coat. In its own module, with no
 * engine behind it, because every card that draws an outfit needs the
 * order and none of them needs the colour search.
 */

type Kind = Pick<GarmentWithColors, "category" | "subtype">;

/**
 * How far out a top is worn: a tee, polo or tank under a shirt, a shirt
 * under an overshirt, everything under a sweater. `null` for anything
 * that is not a top.
 */
export function layerOf(g: Kind): number | null {
  if (g.category === "SWEATER") return 3;
  if (g.category !== "SHIRT") return null;
  if (g.subtype === "OVERSHIRT") return 2;
  if (g.subtype === "CAMISA") return 1;
  return 0;
}

/** Tops from the inside out, the order the top box draws them in, left
 * to right. Stable, so two tops of one layer (an old outfit) keep their
 * incoming order. */
export function sortLayers<T extends Kind>(tops: T[]): T[] {
  return [...tops].sort((a, b) => (layerOf(a) ?? 0) - (layerOf(b) ?? 0));
}

/** The tops of an outfit, inside first. */
export function topLayers<T extends Kind>(garments: T[]): T[] {
  return sortLayers(garments.filter((g) => layerOf(g) !== null));
}

/** The fourth box: accessories first, the coat last, as the builder lists
 * them. The wardrobe order puts the coat first (it leads the rail). */
export function coatLast<T extends Kind>(extras: T[]): T[] {
  return [
    ...extras.filter((g) => g.category !== "OUTERWEAR"),
    ...extras.filter((g) => g.category === "OUTERWEAR"),
  ];
}

/** Every piece of an outfit in the builder's reading order: the top
 * layers inside first, trousers, shoes, accessories, the coat. */
export function stageOrder<T extends Kind>(garments: T[], extras: T[]): T[] {
  const tops = topLayers(garments);
  return [...tops, ...garments.filter((g) => !tops.includes(g)), ...coatLast(extras)];
}
