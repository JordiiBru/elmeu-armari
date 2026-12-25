import type { Category, GarmentWithColors } from "@/lib/prendas/types";
import type { PaletteMatch, SanzoPalette, SavedOutfit } from "./types";
import { matchPieces, matchPiecesOn, paletteSetFor as enginePaletteSetFor } from "./engine";
import { VOCABULARY_THRESHOLD } from "./color-matching";
import { layerOf, sortLayers } from "./layers";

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
 * The top is one box holding up to two layers, the second one asked for
 * (`Picks.keep`). Accessories
 * are optional and many, and they do take part in the palette: a green
 * bag on an outfit whose palette has a green is that outfit, and the
 * same clothes without it are another one. The coat is listed with the
 * accessories and saved with the outfit, but it never takes part in the
 * palette (#177): a layer that comes on and off during the day must not
 * narrow the look.
 */
export type Slot = "TOP" | "PANTS" | "SHOES" | "ACCESSORIES";
export const SLOTS: Slot[] = ["TOP", "PANTS", "SHOES", "ACCESSORIES"];
/** What an outfit cannot be saved without. */
const REQUIRED_SLOTS: Slot[] = ["TOP", "PANTS", "SHOES"];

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
    case "OUTERWEAR":
      // The coat goes last in the accessories (`scoreOptions`).
      return "ACCESSORIES";
    default:
      return null;
  }
}

export interface Picks {
  /** The top layers, inside first: none, one or two. */
  TOP: GarmentWithColors[];
  /** Id of the top that stays put while the other layer is chosen. Unset,
   * a tap swaps the top, as if there were no layers. */
  keep?: string;
  PANTS?: GarmentWithColors;
  SHOES?: GarmentWithColors;
  ACCESSORIES: GarmentWithColors[];
  /** The coat: saved with the outfit, never part of its palette. */
  OUTER?: GarmentWithColors;
}

export const EMPTY_PICKS: Picks = { TOP: [], ACCESSORIES: [] };

/** The pieces the palette is read from, top to bottom and then what you
 * carry. Never the coat. */
export function pickedPieces(picks: Picks): GarmentWithColors[] {
  return [...picks.TOP, picks.PANTS, picks.SHOES, ...picks.ACCESSORIES].filter(
    (g): g is GarmentWithColors => g !== undefined,
  );
}

/** Everything on the stage, the coat last: what is saved, and what the
 * outfit's identity (`outfitKey`) is made of. */
export function allPicked(picks: Picks): GarmentWithColors[] {
  return picks.OUTER ? [...pickedPieces(picks), picks.OUTER] : pickedPieces(picks);
}

export function isPicked(picks: Picks, garment: GarmentWithColors): boolean {
  return allPicked(picks).some((g) => g.id === garment.id);
}

/** The top that stays while the other layer is chosen, if any. */
export function keptTop(picks: Picks): GarmentWithColors | undefined {
  return picks.TOP.find((g) => g.id === picks.keep);
}

/** Whether two tops can be worn one over the other: two of one layer (two
 * tees, two shirts) cannot. */
export function canLayer(a: GarmentWithColors, b: GarmentWithColors): boolean {
  return layerOf(a) !== layerOf(b);
}

/**
 * One tap on a top. A piece that is on comes off. Otherwise it takes the
 * place of whatever is not `kept`, so without a kept layer it is a plain
 * swap, exactly as before there were layers. Which one goes inside is
 * read from the pieces, never asked.
 */
export function toggleTop(
  layers: GarmentWithColors[],
  garment: GarmentWithColors,
  kept?: GarmentWithColors,
): GarmentWithColors[] {
  if (layers.some((g) => g.id === garment.id)) return layers.filter((g) => g.id !== garment.id);
  return kept && canLayer(kept, garment) ? sortLayers([kept, garment]) : [garment];
}

/**
 * Toggles a piece into its slot. A single slot swaps (tapping the same
 * piece again empties it), the top layers as `toggleTop` says,
 * accessories add and remove one by one, and there is one coat at most.
 */
export function togglePick(picks: Picks, garment: GarmentWithColors): Picks {
  const slot = slotOf(garment.category);
  if (!slot) return picks;
  if (garment.category === "OUTERWEAR") {
    const next = { ...picks };
    if (picks.OUTER?.id === garment.id) delete next.OUTER;
    else next.OUTER = garment;
    return next;
  }
  if (slot === "TOP") {
    const TOP = toggleTop(picks.TOP, garment, keptTop(picks));
    return { ...picks, TOP, keep: TOP.length === 2 ? picks.keep : undefined };
  }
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

/** Whether a slot's box has something in it. */
export function isFilled(picks: Picks, slot: Slot): boolean {
  if (slot === "TOP") return picks.TOP.length > 0;
  if (slot === "ACCESSORIES") return picks.ACCESSORIES.length > 0 || picks.OUTER !== undefined;
  return picks[slot] !== undefined;
}

/** The first required slot still empty, or accessories once all are in. */
export function nextSlot(picks: Picks): Slot {
  return REQUIRED_SLOTS.find((s) => !isFilled(picks, s)) ?? "ACCESSORIES";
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
  /** False when it leaves no shared palette at all. For a coat, which
   * never narrows anything, false means it shares none of the palettes
   * the outfit is still open to: it can still be worn, it just does not
   * go. */
  fits: boolean;
  /** White, or a grey shoe: it goes with every palette, so its count says
   * nothing about it. */
  wildcard: boolean;
}

/** The pieces a candidate is judged with: what would be on beside it
 * after the tap, in the palette's terms (never the coat). */
function companionsOf(picks: Picks, garment: GarmentWithColors, slot: Slot): GarmentWithColors[] {
  const pieces = pickedPieces(picks);
  if (garment.category === "OUTERWEAR") return pieces;
  if (slot === "ACCESSORIES") return pieces.filter((p) => p.id !== garment.id);
  if (slot === "TOP") {
    // A layer that is on is judged with the other one; one that is not,
    // with the layer the tap would leave beside it.
    const layers = picks.TOP.some((p) => p.id === garment.id)
      ? picks.TOP
      : toggleTop(picks.TOP, garment, keptTop(picks));
    return [
      ...pieces.filter((p) => slotOf(p.category) !== "TOP"),
      ...layers.filter((p) => p.id !== garment.id),
    ];
  }
  return pieces.filter((p) => slotOf(p.category) !== slot);
}

/**
 * Every candidate for `slot`, scored against what would be on beside it
 * after the tap: a piece already in a single slot is judged as its
 * replacement, not on top of itself, and a top with the layer it would
 * be worn with. Fitting pieces that narrow the most open palettes lead,
 * wildcards after them, and the ones that close every palette last:
 * still offered, because trying is the point, never hidden. Coats come
 * after every accessory: they are the optional extra of an optional box.
 */
export function scoreOptions(
  candidates: GarmentWithColors[],
  picks: Picks,
  slot: Slot,
  totalPalettes: number,
): OptionScore[] {
  const scored = candidates.map((garment) => {
    const base = alivePalettes(companionsOf(picks, garment, slot));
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
    const coat = garment.category === "OUTERWEAR";
    return { garment, palettes, fits, wildcard, free, coat };
  });
  const rank = (s: (typeof scored)[number]) =>
    (s.coat ? 3 : 0) + (!s.fits ? 2 : s.wildcard || s.free ? 1 : 0);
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
  const missing = REQUIRED_SLOTS.filter((s) => !isFilled(picks, s));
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
 * engine's own assignment of the outfit with and without the piece. A
 * coat never completes anything: it is not part of the palette.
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
    if (acc.category === "OUTERWEAR") continue;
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

/** Saved outfits wearing every picked piece, the coat included: the
 * collection, narrowed by the same taps that build a new one. */
export function savedContaining(outfits: SavedOutfit[], picks: Picks): SavedOutfit[] {
  const ids = allPicked(picks).map((g) => g.id);
  if (ids.length === 0) return outfits;
  return outfits.filter((o) => {
    const own = new Set([...o.garments, ...o.accessories].map((g) => g.id));
    return ids.every((id) => own.has(id));
  });
}

/** Picks rebuilt from a saved outfit, to keep trying from it: every top
 * it was saved with, inside first, and its coat. Nothing is dropped, so
 * the stage reads as the saved outfit and is recognised as it. */
export function picksFromOutfit(outfit: SavedOutfit): Picks {
  const picks: Picks = { TOP: [], ACCESSORIES: [] };
  for (const g of [...outfit.garments, ...outfit.accessories]) {
    const slot = slotOf(g.category);
    if (!slot) continue;
    if (g.category === "OUTERWEAR") picks.OUTER ??= g;
    else if (slot === "TOP") picks.TOP.push(g);
    else if (slot === "ACCESSORIES") picks.ACCESSORIES.push(g);
    else picks[slot] = g;
  }
  picks.TOP = sortLayers(picks.TOP);
  if (picks.TOP.length > 1) picks.keep = picks.TOP[0].id;
  return picks;
}
