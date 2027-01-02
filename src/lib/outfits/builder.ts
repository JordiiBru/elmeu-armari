import type { Category, GarmentWithColors } from "@/lib/prendas/types";
import type { PaletteMatch, SanzoPalette, SavedOutfit } from "./types";
import { matchPieces, matchPiecesOn, paletteSetFor as enginePaletteSetFor } from "./engine";
import { VOCABULARY_THRESHOLD } from "./color-matching";
import { isUnderLayer, layerOf, splitTops } from "./layers";

// Every tap rescores every option, and snapping a colour walks the whole
// vocabulary: a piece's palettes are read once per colour set, not once
// per render.
//
// Read at the vocabulary threshold, the looser of the generator's two
// tiers: which palettes are still open must never close on a set that
// `matchPieces` would match from its loose tier, so the counts here are
// the widest the engine allows and the match decides the rest.
const setCache = new Map<string, Set<number> | "any" | null>();
function paletteSetFor(g: GarmentWithColors): Set<number> | "any" | null {
  const key = `${g.id}:${g.colors.map((c) => c.hex).join(",")}`;
  if (!setCache.has(key)) setCache.set(key, enginePaletteSetFor(g, VOCABULARY_THRESHOLD));
  return setCache.get(key)!;
}

/**
 * The outfit builder on "què em poso?": one piece per slot, tried and
 * swapped by hand, with the palette recomputed on every tap.
 *
 * Pure on purpose. The component only holds the picks; everything it
 * shows (which options still fit, how many palettes each keeps, the
 * palette the pieces are worn in, the saved outfits that already contain
 * them) comes from here, through the engine's own measure — the builder
 * never runs a second colour search that could drift from the generator.
 *
 * A jersei and a samarreta share one slot, the top, which is always the
 * outermost one; a second one worn under it has a box of its own (LAYER)
 * and counts like any other piece of clothing. The coat (OUTER) is saved with the outfit
 * but never takes part in the palette (#177): a layer that comes on and
 * off during the day must not narrow the look. Accessories are optional
 * and many, and they do take part in the palette: a green bag on an
 * outfit whose palette has a green is that outfit, and the same clothes
 * without it are another one.
 */
export type Slot = "OUTER" | "LAYER" | "TOP" | "PANTS" | "SHOES" | "ACCESSORIES";
/** The boxes in reading order, three to a row, so each column is one
 * thing: the extras (coat, accessories), the two tops, trousers over
 * shoes. */
export const SLOTS: Slot[] = ["OUTER", "TOP", "PANTS", "ACCESSORIES", "LAYER", "SHOES"];
/** The extras' column, drawn narrower than the clothes. */
export const SIDE_SLOTS = new Set<Slot>(["OUTER", "ACCESSORIES"]);
/** What an outfit cannot be saved without. */
const REQUIRED_SLOTS: Slot[] = ["TOP", "PANTS", "SHOES"];

/** The box a category goes to by itself. A second top is only ever put in
 * LAYER by hand, from that box. */
export function slotOf(category: Category | string): Slot | null {
  switch (category) {
    case "SHIRT":
    case "SWEATER":
      return "TOP";
    case "PANTS":
      return "PANTS";
    case "SHOES":
      return "SHOES";
    case "ACCESSORI":
      return "ACCESSORIES";
    case "OUTERWEAR":
      return "OUTER";
    default:
      return null;
  }
}

export interface Picks {
  OUTER?: GarmentWithColors;
  LAYER?: GarmentWithColors;
  TOP?: GarmentWithColors;
  PANTS?: GarmentWithColors;
  SHOES?: GarmentWithColors;
  ACCESSORIES: GarmentWithColors[];
}

export const EMPTY_PICKS: Picks = { ACCESSORIES: [] };

/** The pieces the palette is read from, top to bottom and then what you
 * carry. Never the coat. */
export function pickedPieces(picks: Picks): GarmentWithColors[] {
  return [picks.TOP, picks.LAYER, picks.PANTS, picks.SHOES, ...picks.ACCESSORIES].filter(
    (g): g is GarmentWithColors => g !== undefined,
  );
}

/** Everything on the stage: what is saved, and what the outfit's identity
 * (`outfitKey`) is made of. */
export function allPicked(picks: Picks): GarmentWithColors[] {
  return picks.OUTER ? [...pickedPieces(picks), picks.OUTER] : pickedPieces(picks);
}

export function isPicked(picks: Picks, garment: GarmentWithColors): boolean {
  return allPicked(picks).some((g) => g.id === garment.id);
}

/**
 * What can be tried in a box. TOP offers every top, and once something is
 * worn under it only what goes over that piece. LAYER offers tees and
 * shirts, none that would go over the top already on; a tee still goes
 * under a tee, so that box is never a dead end. The piece a box holds is
 * always offered, to take it off again.
 */
export function candidatesFor(pool: GarmentWithColors[], picks: Picks, slot: Slot): GarmentWithColors[] {
  if (slot !== "TOP" && slot !== "LAYER") return pool.filter((g) => slotOf(g.category) === slot);
  const { TOP: over, LAYER: under } = picks;
  return pool.filter((g) => {
    if (slotOf(g.category) !== "TOP") return false;
    if (g.id === picks[slot]?.id) return true;
    if (slot === "TOP") return !under || layerOf(g)! > layerOf(under)!;
    return g.id !== over?.id && isUnderLayer(g) && (!over || layerOf(g)! <= layerOf(over)!);
  });
}

/**
 * Toggles a piece into the box being filled. A single slot swaps (tapping
 * the same piece again empties it); accessories add and remove one by one.
 */
export function togglePick(
  picks: Picks,
  garment: GarmentWithColors,
  slot: Slot | null = slotOf(garment.category),
): Picks {
  if (!slot) return picks;
  if (slot === "ACCESSORIES") {
    const has = picks.ACCESSORIES.some((g) => g.id === garment.id);
    return {
      ...picks,
      ACCESSORIES: has
        ? picks.ACCESSORIES.filter((g) => g.id !== garment.id)
        : [...picks.ACCESSORIES, garment],
    };
  }
  const next = { ...picks };
  if (picks[slot]?.id === garment.id) delete next[slot];
  else next[slot] = garment;
  return next;
}

/** The first required slot still empty, or accessories once all are in. */
export function nextSlot(picks: Picks): Slot {
  return REQUIRED_SLOTS.find((s) => !picks[s as Exclude<Slot, "ACCESSORIES">]) ?? "ACCESSORIES";
}

/**
 * The palettes every coloured piece in `pieces` can share. `null` while
 * nothing narrows it (no piece yet, or only wildcards and colourless
 * ones): every palette is still open. An empty set is a dead end.
 */
export function alivePalettes(pieces: GarmentWithColors[]): Set<number> | null {
  const sets: Set<number>[] = [];
  for (const g of pieces) {
    if (g.colors.length === 0) continue;
    const set = paletteSetFor(g);
    if (set === "any") continue;
    if (set === null) return new Set();
    sets.push(set);
  }
  if (sets.length === 0) return null;
  const [first, ...rest] = sets;
  return new Set([...first].filter((id) => rest.every((s) => s.has(id))));
}

export interface OptionScore {
  garment: GarmentWithColors;
  /** Palettes still open with this piece in its slot; `null` = it does
   * not narrow anything (a wildcard or a colourless accessory). */
  palettes: number | null;
  /** False when it leaves no shared palette at all. A coat narrows
   * nothing: for it, false means it shares none of the palettes the
   * outfit is still open to. */
  fits: boolean;
  /** White, or a grey shoe: it goes with every palette, so its count says
   * nothing about it. */
  wildcard: boolean;
}

/**
 * Every candidate for `slot`, scored against what is picked in the other
 * slots: a piece already in this slot is judged as its replacement, not
 * on top of itself. Fitting pieces that narrow the most open palettes
 * lead, wildcards after them, and the ones that close every palette
 * last: still offered, because trying is the point, never hidden.
 */
export function scoreOptions(
  candidates: GarmentWithColors[],
  picks: Picks,
  slot: Slot,
  totalPalettes: number,
): OptionScore[] {
  const pieces = pickedPieces(picks);
  const inSlot = slot === "ACCESSORIES" ? undefined : picks[slot]?.id;
  const shared = alivePalettes(pieces.filter((p) => p.id !== inSlot));
  const scored = candidates.map((garment) => {
    // A picked accessory is judged without itself; nothing else changes.
    const base =
      slot === "ACCESSORIES" && pieces.some((p) => p.id === garment.id)
        ? alivePalettes(pieces.filter((p) => p.id !== garment.id))
        : shared;
    const own = garment.colors.length === 0 ? "free" : paletteSetFor(garment);
    let palettes: number | null;
    if (own === "free" || own === "any") {
      palettes = own === "any" ? (base?.size ?? totalPalettes) : null;
    } else if (own === null) {
      palettes = 0;
    } else {
      palettes = base === null ? own.size : [...own].filter((id) => base.has(id)).length;
    }
    const fits = palettes === null || palettes > 0;
    const wildcard = own === "any";
    const free = own === "free";
    return { garment, palettes, fits, wildcard, free };
  });
  const rank = (s: (typeof scored)[number]) => (!s.fits ? 2 : s.wildcard || s.free ? 1 : 0);
  return scored
    .map((s, i) => ({ s, i }))
    .sort(
      (a, b) =>
        rank(a.s) - rank(b.s) ||
        (b.s.palettes ?? 0) - (a.s.palettes ?? 0) ||
        a.i - b.i,
    )
    .map(({ s }) => ({ garment: s.garment, palettes: s.palettes, fits: s.fits, wildcard: s.wildcard }));
}

export interface BuildState {
  /** Required slots still empty. */
  missing: Slot[];
  /** Primary palette first; empty until two coloured pieces share one. */
  matches: PaletteMatch[];
  /** Palettes still open, for the line under the stage. */
  open: number | null;
}

/**
 * `prefer` is a palette to keep in the list even when the engine would
 * not lead with it: the one a saved outfit was saved with, loaded back
 * into the builder. It goes first, so the outfit reads as it was saved.
 */
export function buildState(picks: Picks, palettes: SanzoPalette[], prefer?: number | null): BuildState {
  const pieces = pickedPieces(picks);
  const missing = REQUIRED_SLOTS.filter((s) => !picks[s as Exclude<Slot, "ACCESSORIES">]);
  const open = alivePalettes(pieces);
  let matches = pieces.length >= 2 ? matchPieces(pieces, palettes) : [];
  if (prefer != null && !matches.some((m) => m.palette.id === prefer)) {
    const kept = matchPiecesOn(pieces, palettes, prefer);
    if (kept) matches = [kept, ...matches];
  }
  return { missing, matches, open: open?.size ?? null };
}

/**
 * Accessories that wear a colour of `match`'s palette the outfit does
 * not wear yet: the bag that brings the palette's green in. Read off the
 * engine's own assignment of the outfit with and without the piece.
 */
export function completingAccessories(
  picks: Picks,
  match: PaletteMatch | undefined,
  accessories: GarmentWithColors[],
  palettes: SanzoPalette[],
): Set<string> {
  const out = new Set<string>();
  if (!match) return out;
  const pieces = pickedPieces(picks);
  const worn = new Set(match.colorAssignments.map((a) => a.paletteColorIndex));
  for (const acc of accessories) {
    if (acc.colors.length === 0 || pieces.some((p) => p.id === acc.id)) continue;
    const withIt = matchPieces([...pieces, acc], palettes).find(
      (m) => m.palette.id === match.palette.id,
    );
    if (!withIt) continue;
    const added = withIt.colorAssignments.some(
      (a) => a.garmentId === acc.id && !worn.has(a.paletteColorIndex),
    );
    if (added) out.add(acc.id);
  }
  return out;
}

/** Saved outfits wearing every picked piece: the collection, narrowed by
 * the same taps that build a new one. */
export function savedContaining(outfits: SavedOutfit[], picks: Picks): SavedOutfit[] {
  const ids = allPicked(picks).map((g) => g.id);
  if (ids.length === 0) return outfits;
  return outfits.filter((o) => {
    const own = new Set([...o.garments, ...o.accessories].map((g) => g.id));
    return ids.every((id) => own.has(id));
  });
}

/** Picks rebuilt from a saved outfit, to keep trying from it, with both
 * its tops and its coat. */
export function picksFromOutfit(outfit: SavedOutfit): Picks {
  return picksFromPieces(outfit.garments, outfit.accessories);
}

/** Picks from loose pieces: the clothes, and what goes with them. */
export function picksFromPieces(clothes: GarmentWithColors[], extras: GarmentWithColors[] = []): Picks {
  const { top, layer } = splitTops(clothes);
  const picks: Picks = { ACCESSORIES: [] };
  if (top) picks.TOP = top;
  if (layer) picks.LAYER = layer;
  for (const g of [...clothes, ...extras]) {
    const slot = slotOf(g.category);
    if (!slot || slot === "TOP") continue;
    if (slot === "ACCESSORIES") picks.ACCESSORIES.push(g);
    else picks[slot] = g;
  }
  return picks;
}
