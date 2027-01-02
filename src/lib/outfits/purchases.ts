import type { Category, GarmentWithColors } from "@/lib/prendas/types";
import type { SanzoPalette } from "./types";
import type { OwnedPalette } from "./owned-palettes";
import { allOutfitGroupsForGarment, candidatesFor } from "./engine";
import { perceptualDistance } from "./color-matching";
import { DUPLICATE_DISTANCE, hypothetical, isWearableIn, SHOPPING_CATEGORIES, type ShoppingCategory } from "./shopping";

/** Looks kept per purchase. */
const LOOKS = 4;

interface PurchaseLook {
  garments: GarmentWithColors[];
  accessories: GarmentWithColors[];
}

type PurchaseKind = ShoppingCategory | "ACCESSORI";

/** One thing to buy, a kind of piece in a colour, and what it closes. */
export interface Purchase {
  category: PurchaseKind;
  hex: string;
  /** The palettes that only lacked this colour. */
  closes: SanzoPalette[];
  looks: PurchaseLook[];
}

/** The looks a new piece makes that leave nothing to buy in a palette: every
 * colour worn, or owned in some other piece. */
function closingLooks(
  category: Category,
  hex: string,
  entry: OwnedPalette,
  pool: GarmentWithColors[],
): GarmentWithColors[][] {
  const { palette, missing } = entry;
  const elsewhere = new Set(entry.elsewhere.map((e) => e.index));
  return allOutfitGroupsForGarment(hypothetical(category, hex), pool, [palette])
    .map((group) => ({
      garments: group.garments,
      worn: new Set(group.palettes[0].colorAssignments.map((a) => a.paletteColorIndex)),
    }))
    .filter((l) => l.worn.has(missing[0]) && palette.colores.every((_, i) => l.worn.has(i) || elsewhere.has(i)))
    .sort((a, b) => b.worn.size - a.worn.size || a.garments.length - b.garments.length)
    .map((l) => l.garments);
}

/** The looks of several palettes, one of each in turn, each as unlike the
 * ones before it as its palette allows. */
function pickLooks(perPalette: GarmentWithColors[][][]): PurchaseLook[] {
  const shown = new Map<string, number>();
  const left = perPalette.map((looks) => [...looks]);
  const out: PurchaseLook[] = [];
  while (out.length < LOOKS && left.some((l) => l.length > 0)) {
    for (const looks of left) {
      if (looks.length === 0 || out.length === LOOKS) continue;
      const use = (l: GarmentWithColors[]) => l.reduce((n, g) => n + (shown.get(g.id) ?? 0), 0);
      const best = looks.reduce((b, l, i) => (use(l) < use(looks[b]) ? i : b), 0);
      const [garments] = looks.splice(best, 1);
      for (const g of garments) shown.set(g.id, (shown.get(g.id) ?? 0) + 1);
      out.push({ garments, accessories: [] });
    }
  }
  return out;
}

/**
 * What to buy, best first, read from the palettes that lack a single colour:
 * the piece that closes most of them, then the one that makes most outfits.
 * One purchase per colour, in the piece it does most as, and a kind already
 * on the list gives way to others, or the list would be six sweaters. Only
 * colours a person wears in that kind of piece (`isWearableIn`). A palette
 * no piece of clothing closes is left for an accessory, at the end.
 */
export function recommendPurchases(owned: OwnedPalette[], pool: GarmentWithColors[]): Purchase[] {
  const short = owned.filter((p) => p.missing.length === 1);
  const gapOf = (p: OwnedPalette) => p.palette.colores[p.missing[0]].toLowerCase();
  const hexes = [...new Set(short.map(gapOf))];

  const options = hexes.flatMap((hex) => {
    // A colour also closes the palettes that lack a near one it reads as.
    const reads = new Set(candidatesFor(hex).map((c) => c.canonical.hex.toLowerCase()));
    const targets = short.filter((p) => reads.has(gapOf(p)));
    return SHOPPING_CATEGORIES.filter((category) => isWearableIn(category, hex)).flatMap((category) => {
      const closing = targets
        .map((p) => ({ palette: p.palette, looks: closingLooks(category, hex, p, pool) }))
        .filter((c) => c.looks.length > 0);
      if (closing.length === 0) return [];
      return [{ category, hex, closing, total: closing.reduce((n, c) => n + c.looks.length, 0) }];
    });
  });

  const picked: Purchase[] = [];
  const closed = new Set<number>();
  const kinds = new Map<PurchaseKind, number>();
  let left = options;
  while (left.length > 0) {
    // What it closes that nothing above it on the list does already.
    const news = (o: (typeof options)[number]) => o.closing.filter((c) => !closed.has(c.palette.id)).length;
    const weight = (o: (typeof options)[number]) => o.total / (1 + (kinds.get(o.category) ?? 0)) ** 2;
    left = left.filter((o) => news(o) > 0);
    if (left.length === 0) break;
    const best = left.reduce((a, b) => (news(b) - news(a) || weight(b) - weight(a)) > 0 ? b : a);
    picked.push({
      category: best.category,
      hex: best.hex,
      closes: best.closing.map((c) => c.palette),
      looks: pickLooks(best.closing.map((c) => c.looks)),
    });
    for (const c of best.closing) closed.add(c.palette.id);
    kinds.set(best.category, (kinds.get(best.category) ?? 0) + 1);
    left = left.filter((o) => perceptualDistance(o.hex, best.hex) >= DUPLICATE_DISTANCE);
  }

  const byId = new Map(pool.map((g) => [g.id, g]));
  const byAccessory = new Map<string, OwnedPalette[]>();
  for (const p of short) {
    if (!closed.has(p.palette.id)) byAccessory.set(gapOf(p), [...(byAccessory.get(gapOf(p)) ?? []), p]);
  }
  const accessories = [...byAccessory].map(([hex, entries]): Purchase => {
    // A bag stands for any accessory: the drawing needs a kind.
    const piece = { ...hypothetical("ACCESSORI", hex), subtype: "BOSSA" };
    const looks = entries.map((e) =>
      e.looks.filter((l) => l.worn.length === e.worn.length).map((l) => l.ids.map((id) => byId.get(id)!)),
    );
    return {
      category: "ACCESSORI",
      hex,
      closes: entries.map((e) => e.palette),
      looks: pickLooks(looks).map((l) => ({ ...l, accessories: [piece] })),
    };
  });
  return [...picked, ...accessories.sort((a, b) => b.closes.length - a.closes.length)];
}
