// Trip planning ("fer la maleta"): which outfit each day of a trip, from a
// pool of pieces the person is willing to pack. Pure, no Prisma, no clock:
// the caller hands in the days, so it runs the same in a test and in the
// browser. Nothing here is saved, and the clean/dirty state of the wardrobe
// is ignored on purpose: the trip is in the future, everything will have
// been washed by then.

import type { Category, GarmentWithColors } from "@/lib/prendas/types";
import type { OutfitGroup, SanzoPalette } from "./types";
import { allOutfitGroupsForGarment, generateOutfitGroupsForGarment, isGreyColour } from "./engine";
import { suggestAccessories } from "./accessories";
import { perceptualDistance } from "./color-matching";
import { addDays, daysBetween, dayToISO } from "./week";

export type TripWeather = "hot" | "cold" | "mixed";

/** The weather a trip is planned for, read from the pieces packed: a coat
 * means cold, a sweater means it turns, neither means heat. */
export function weatherFor(pool: GarmentWithColors[]): TripWeather {
  const coat = pool.some((g) => g.category === "OUTERWEAR");
  const sweater = pool.some((g) => g.category === "SWEATER");
  if (coat && sweater) return "mixed";
  if (coat) return "cold";
  if (sweater) return "mixed";
  return "hot";
}

/** "minimize": as few pieces in the suitcase as the wear limits allow.
 * "noRepeat": a different look every day, fresh pieces first. */
export type PackMode = "minimize" | "noRepeat";

/** Longest trip the planner accepts: a month already means ~30 runs of the
 * engine, and nobody packs a suitcase for longer. */
export const MAX_TRIP_DAYS = 31;

/** With laundry on, a wash happens at the end of every second day of the
 * trip (after day 2, 4, ...), never after the last one. */
export const LAUNDRY_EVERY_DAYS = 2;

/** How many days a piece can be worn between two washes. Tops are worn
 * once; trousers three times. Without laundry the whole trip is one cycle,
 * so the same limits hold for the trip. */
export const MAX_WEARS_BETWEEN_WASHES: Partial<Record<Category, number>> = {
  SHIRT: 1,
  SWEATER: 1,
  PANTS: 3,
};

const CLOTHES = new Set<Category>(["SHIRT", "SWEATER", "PANTS"]);
const TOPS = new Set<Category>(["SHIRT", "SWEATER"]);

/** The engine never returns more than this many groups per call. */
const ENGINE_LIMIT = 60;

// What a look costs, each weight above everything under it put together,
// down to the palette: pieces, then weather, then not repeating a proposal,
// then how closed the palette is.

/** One extra (or repeated) piece. */
const PIECE_WEIGHT = 2000;

/** Shorts in the cold, a sweater in the heat: last, never excluded. */
const OUT_OF_SEASON_WEIGHT = 800;

/** A look the person has already been shown. */
const SEEN_WEIGHT = 400;

/** Each colour of the palette that neither the clothes nor a packed
 * accessory wear: a closed palette is the look to propose. */
const OPEN_COLOUR_WEIGHT = 40;

/** A palette already worn on another day of the trip. */
const PALETTE_AGAIN_WEIGHT = 60;

/** A look no packed accessory goes with. */
const NO_ACCESSORY_WEIGHT = 20;

/** How much chance moves a look: most of it per palette, so that one with
 * three looks comes up as often as one with three hundred. Under one open
 * colour in all, so chance picks among equals and never opens a palette. */
const PALETTE_CHANCE = 30;
const LOOK_CHANCE = 8;

export interface TripInput {
  /** First and last day of the trip, UTC-midnight day keys, inclusive. */
  start: Date;
  end: Date;
  weather: TripWeather;
  mode: PackMode;
  laundry: boolean;
  /** Shirts, sweaters, trousers and coats the plan may use. Other
   * categories are ignored. */
  pool: GarmentWithColors[];
  /** Shoes packed: one pair per day, repeated freely. */
  shoes: GarmentWithColors[];
  /** Accessories packed: suggested on the days they match. */
  accessories: GarmentWithColors[];
  palettes: SanzoPalette[];
  /** Looks (`TripDay.look`) from earlier proposals: "fer la maleta" again
   * proposes others while there are any. */
  seen?: ReadonlySet<string>;
  /** Another number, another choice among equally good looks. The same one
   * always gives the same plan; without it there is no chance at all. */
  seed?: number;
}

/** Why a day has no outfit, most basic cause first. */
export type MissingPiece = "shoes" | "top" | "pants" | "uncoloured" | "colour";

export interface TripDay {
  /** YYYY-MM-DD */
  date: string;
  /** Shirt and/or sweater, trousers and shoes, in the engine's order;
   * null when no combination was possible. */
  outfit: GarmentWithColors[] | null;
  palette: SanzoPalette | null;
  /** Cold, or a sweater day in mixed weather, and a coat was packed.
   * No coat in the pool means none, without a warning: the person knows
   * what they own. */
  coat: GarmentWithColors | null;
  accessories: GarmentWithColors[];
  missing: MissingPiece | null;
  /** The day's look before layers, to pass back in `seen`. */
  look: string | null;
}

export interface LaundrySession {
  /** The day the wash happens, at its end. YYYY-MM-DD */
  after: string;
  garments: GarmentWithColors[];
}

export interface TripPlan {
  days: TripDay[];
  laundry: LaundrySession[];
  /** Every piece that has to go in the suitcase, once. */
  packed: GarmentWithColors[];
  nights: number;
  /** Fewer pairs of shoes than days: some pair is worn twice. */
  shoesRepeat: boolean;
}

export type TripError = "range" | "tooLong";

/** Every day of the trip, or why the range cannot be planned. */
export function tripDays(start: Date, end: Date): Date[] | TripError {
  const span = daysBetween(start, end) + 1;
  if (span < 1) return "range";
  if (span > MAX_TRIP_DAYS) return "tooLong";
  return Array.from({ length: span }, (_, i) => addDays(start, i));
}

interface Candidate {
  clothes: GarmentWithColors[];
  shoes: GarmentWithColors;
  palette: SanzoPalette;
  /** Colour distance to the palette: lower is a closer match. */
  distance: number;
  /** Colours of the palette the clothes leave unworn. */
  open: number;
  /** The palette and which of its colours are worn. */
  worn: string;
  key: string;
}

function clothesKey(garments: GarmentWithColors[]): string {
  return garments
    .map((g) => g.id)
    .sort()
    .join(",");
}

/** Colours of its palette a group does not wear. */
function openColours(group: OutfitGroup): number {
  const { palette, colorAssignments } = group.palettes[0];
  return palette.colores.length - new Set(colorAssignments.map((a) => a.paletteColorIndex)).size;
}

function wornKey(group: OutfitGroup): string {
  const { palette, colorAssignments } = group.palettes[0];
  return `${palette.id}:${[...new Set(colorAssignments.map((a) => a.paletteColorIndex))].sort().join()}`;
}

/**
 * Every look the pieces make: not the ranked list, which keeps 60 and, on a
 * real wardrobe, drew 56 of them from two palettes. The same clothes with
 * another pair of shoes are another candidate, under the same `key`.
 */
function looksOf(pieces: GarmentWithColors[], palettes: SanzoPalette[]): Candidate[] {
  const looks: Candidate[] = [];
  for (const pants of pieces) {
    if (pants.category !== "PANTS") continue;
    for (const group of allOutfitGroupsForGarment(pants, pieces, palettes)) {
      const shoes = group.garments.find((g) => g.category === "SHOES");
      const clothes = group.garments.filter((g) => CLOTHES.has(g.category));
      if (!shoes) continue;
      looks.push({
        clothes,
        shoes,
        palette: group.palettes[0].palette,
        distance: group.bestDistance,
        open: openColours(group),
        worn: wornKey(group),
        key: clothesKey(clothes),
      });
    }
  }
  return looks;
}

/** A number in [0, 1) that depends only on the text (FNV-1a). */
function chance(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  // One more mix: texts that differ in the last character come out close.
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** How far a coat sits from the day's palette: its worst coloured colour
 * against the nearest palette colour. Black, white and greys cost nothing,
 * they go with everything. */
function coatDistance(coat: GarmentWithColors, palette: SanzoPalette | null): number {
  if (!palette) return 0;
  let worst = 0;
  for (const { hex } of coat.colors) {
    if (isGreyColour(hex)) continue;
    const nearest = Math.min(...palette.colores.map((p) => perceptualDistance(hex, p)));
    worst = Math.max(worst, nearest);
  }
  return worst;
}

function pickCoat(
  coats: GarmentWithColors[],
  palette: SanzoPalette | null,
  mode: PackMode,
  used: Set<string>,
): GarmentWithColors | null {
  let best: GarmentWithColors | null = null;
  let bestCost = Infinity;
  for (const coat of coats) {
    // minimize: the coat already packed wins; noRepeat: a new one wins.
    const reuse = used.has(coat.id);
    const penalty = (mode === "minimize" ? !reuse : reuse) ? PIECE_WEIGHT : 0;
    const cost = penalty + coatDistance(coat, palette);
    if (cost < bestCost) {
      bestCost = cost;
      best = coat;
    }
  }
  return best;
}

/** Which top to add over or under the day's, or null. A sweater is always
 * worn over a shirt when it is not hot; in the cold a shirt also gets a
 * sweater over it. The person can still leave a layer off on the day. */
function layerWanted(weather: TripWeather, clothes: GarmentWithColors[]): Category | null {
  if (weather === "hot") return null;
  const shirt = clothes.some((g) => g.category === "SHIRT");
  const sweater = clothes.some((g) => g.category === "SWEATER");
  if (sweater && !shirt) return "SHIRT";
  if (weather === "cold" && shirt && !sweater) return "SWEATER";
  return null;
}

/** No forecast, so in mixed weather a cold day is one whose outfit carries
 * a sweater: the engine already ranks sweaters for the weather. */
function needsCoat(weather: TripWeather, outfit: GarmentWithColors[] | null): boolean {
  if (weather === "cold") return true;
  if (weather === "hot") return false;
  return outfit?.some((g) => g.category === "SWEATER") ?? false;
}

export function planTrip(input: TripInput): TripPlan | TripError {
  const dates = tripDays(input.start, input.end);
  if (typeof dates === "string") return dates;

  const clothes = input.pool.filter((g) => CLOTHES.has(g.category));
  const coats = input.pool.filter((g) => g.category === "OUTERWEAR");
  const shoes = input.shoes.filter((g) => g.category === "SHOES");
  const accessories = input.accessories.filter((g) => g.category === "ACCESSORI");
  const sweaterInSeason = input.weather !== "hot";
  const shortsInSeason = input.weather !== "cold";

  const wears = new Map<string, number>();
  const used = new Set<string>();
  const usedKeys = new Set<string>();
  const usedCoats = new Set<string>();
  const usedShoes = new Set<string>();
  const sinceWash = new Map<string, GarmentWithColors>();
  const usedPalettes = new Set<number>();

  const available = (g: GarmentWithColors) =>
    (wears.get(g.id) ?? 0) < (MAX_WEARS_BETWEEN_WASHES[g.category] ?? Infinity);

  const all = shoes.length > 0 ? looksOf([...clothes, ...shoes], input.palettes) : [];
  const candidatesFor = (pieces: GarmentWithColors[]): Candidate[] => {
    const ids = new Set(pieces.map((g) => g.id));
    const left = all.filter((c) => c.clothes.every((g) => ids.has(g.id)));
    // The engine is more lenient with few pieces: ask it again before
    // calling a day impossible.
    return left.length > 0 || shoes.length === 0 ? left : looksOf([...pieces, ...shoes], input.palettes);
  };

  // Which accessories go with a look depends only on its palette and the
  // colours already worn, and a few hundred of those cover thousands of looks.
  const matches = new Map<string, { any: boolean; accent: boolean }>();
  const accessoriesFor = (c: Candidate) => {
    let found = matches.get(c.worn);
    if (!found) {
      const list = suggestAccessories([...c.clothes, c.shoes], c.palette, accessories);
      found = { any: list.length > 0, accent: list.some((m) => m.accent) };
      matches.set(c.worn, found);
    }
    return found;
  };

  /** What the palette of a look costs, whatever the day. */
  const paletteCosts = new Map<Candidate, number>();
  const paletteCost = (c: Candidate): number => {
    const known = paletteCosts.get(c);
    if (known !== undefined) return known;
    const matching = accessoriesFor(c);
    // One that brings a colour the clothes do not wear closes it a bit more.
    const open = Math.max(0, c.open - (matching.accent ? 1 : 0));
    const luck =
      input.seed === undefined
        ? 0
        : PALETTE_CHANCE * chance(`${input.seed}:${c.palette.id}`) + LOOK_CHANCE * chance(`${input.seed}:${c.key}`);
    const cost =
      open * OPEN_COLOUR_WEIGHT +
      (accessories.length > 0 && !matching.any ? NO_ACCESSORY_WEIGHT : 0) +
      Math.min(c.distance, 100) / 10 +
      luck;
    paletteCosts.set(c, cost);
    return cost;
  };

  const outOfSeason = (c: Candidate): boolean =>
    c.clothes.some(
      (g) =>
        (!sweaterInSeason && g.category === "SWEATER") ||
        (!shortsInSeason && g.category === "PANTS" && g.length === "SHORT"),
    );

  /** What a look adds to the suitcase: its own pieces not packed yet, and
   * what comes with them, a layer and the first coat. */
  const added = (c: Candidate): number =>
    c.clothes.filter((g) => !used.has(g.id)).length +
    (usedShoes.has(c.shoes.id) ? 0 : 1) +
    (layerWanted(input.weather, c.clothes) ? 1 : 0) +
    (coats.length > 0 && usedCoats.size === 0 && needsCoat(input.weather, c.clothes) ? 1 : 0);

  const cost = (c: Candidate): number => {
    const pieces = input.mode === "minimize" ? added(c) : c.clothes.filter((g) => used.has(g.id)).length;
    return (
      pieces * PIECE_WEIGHT +
      (outOfSeason(c) ? OUT_OF_SEASON_WEIGHT : 0) +
      (input.seen?.has(c.key) ? SEEN_WEIGHT : 0) +
      (usedPalettes.has(c.palette.id) ? PALETTE_AGAIN_WEIGHT : 0) +
      paletteCost(c)
    );
  };

  // The last day of the wash cycle a day belongs to: the next wash, or the
  // end of the trip.
  const cycleEnd = (dayNumber: number): number =>
    input.laundry
      ? Math.min(Math.ceil(dayNumber / LAUNDRY_EVERY_DAYS) * LAUNDRY_EVERY_DAYS, dates.length)
      : dates.length;

  // A second top over or under the day's, checked by the engine against the
  // rest of the outfit. A layer only goes on when the tops left in the cycle
  // still cover the days left in it: a warmer Monday must not leave Friday
  // with nothing to wear.
  const addLayer = (
    chosen: Candidate,
    wearable: GarmentWithColors[],
    dayNumber: number,
  ): { garments: GarmentWithColors[]; palette: SanzoPalette } | null => {
    const need = layerWanted(input.weather, chosen.clothes);
    if (!need) return null;
    const today = new Set(chosen.clothes.map((g) => g.id));
    const options = wearable.filter((g) => g.category === need && !today.has(g.id));
    if (options.length === 0) return null;
    const spare = wearable
      .filter((g) => TOPS.has(g.category) && !today.has(g.id))
      .reduce((sum, g) => sum + (MAX_WEARS_BETWEEN_WASHES[g.category] ?? 1) - (wears.get(g.id) ?? 0), 0);
    if (spare - 1 < cycleEnd(dayNumber) - dayNumber) return null;

    const top = chosen.clothes.find((g) => TOPS.has(g.category));
    const rest = chosen.clothes.filter((g) => g !== top);
    if (!top) return null;
    const { groups } = generateOutfitGroupsForGarment(
      top,
      [...rest, chosen.shoes, ...options],
      input.palettes,
      ENGINE_LIMIT,
      0,
      sweaterInSeason,
      shortsInSeason,
    );
    let best: { garments: GarmentWithColors[]; palette: SanzoPalette } | null = null;
    let bestCost = Infinity;
    for (const [rank, group] of groups.entries()) {
      const layer = group.garments.find((g) => g.category === need);
      if (!layer || !group.garments.some((g) => g.category === "PANTS")) continue;
      // minimize: a layer already packed wins; noRepeat: a new one wins.
      const reuse = used.has(layer.id);
      const penalty = (input.mode === "minimize" ? !reuse : reuse) ? PIECE_WEIGHT : 0;
      const total = penalty + openColours(group) * OPEN_COLOUR_WEIGHT + rank / 2;
      if (total < bestCost) {
        bestCost = total;
        best = { garments: group.garments, palette: group.palettes[0].palette };
      }
    }
    return best;
  };

  const days: TripDay[] = [];
  const laundry: LaundrySession[] = [];

  dates.forEach((date, i) => {
    const wearable = clothes.filter(available);
    let options = candidatesFor(wearable);
    // Two tops in one day only while the rest of the wash cycle keeps one a
    // day, the same rule `addLayer` follows.
    const topsLeft = wearable
      .filter((g) => TOPS.has(g.category))
      .reduce((sum, g) => sum + (MAX_WEARS_BETWEEN_WASHES[g.category] ?? 1) - (wears.get(g.id) ?? 0), 0);
    if (topsLeft - 2 < cycleEnd(i + 1) - (i + 1)) {
      const single = options.filter((c) => c.clothes.filter((g) => TOPS.has(g.category)).length === 1);
      if (single.length > 0) options = single;
    }
    if (input.mode === "noRepeat") {
      const unseen = options.filter((c) => !usedKeys.has(c.key));
      if (unseen.length > 0) options = unseen;
    }
    let chosen: Candidate | null = null;
    let lowest = Infinity;
    for (const c of options) {
      const price = cost(c);
      if (price < lowest) {
        lowest = price;
        chosen = c;
      }
    }

    let missing: MissingPiece | null = null;
    if (!chosen) {
      if (shoes.length === 0) missing = "shoes";
      else if (!wearable.some((g) => TOPS.has(g.category))) missing = "top";
      else if (!wearable.some((g) => g.category === "PANTS")) missing = "pants";
      else if (wearable.some((g) => g.colors.length === 0)) missing = "uncoloured";
      else missing = "colour";
    }

    const dayNumber = i + 1;
    const layered = chosen ? addLayer(chosen, wearable, dayNumber) : null;
    const outfit = layered?.garments ?? (chosen ? [...chosen.clothes, chosen.shoes] : null);
    const palette = layered?.palette ?? chosen?.palette ?? null;
    const coat =
      chosen !== null && needsCoat(input.weather, outfit)
        ? pickCoat(coats, palette, input.mode, usedCoats)
        : null;

    if (chosen && outfit) {
      usedKeys.add(chosen.key);
      if (palette) usedPalettes.add(palette.id);
      usedShoes.add(chosen.shoes.id);
      for (const g of outfit.filter((x) => CLOTHES.has(x.category))) {
        used.add(g.id);
        wears.set(g.id, (wears.get(g.id) ?? 0) + 1);
        sinceWash.set(g.id, g);
      }
    }
    if (coat) usedCoats.add(coat.id);

    days.push({
      date: dayToISO(date),
      outfit,
      palette,
      coat,
      accessories: outfit
        ? suggestAccessories(outfit, palette, accessories).map((s) => s.garment)
        : [],
      missing,
      look: chosen?.key ?? null,
    });

    const isLast = dayNumber === dates.length;
    if (input.laundry && dayNumber % LAUNDRY_EVERY_DAYS === 0 && !isLast && sinceWash.size > 0) {
      laundry.push({ after: dayToISO(date), garments: [...sinceWash.values()] });
      sinceWash.clear();
      wears.clear();
    }
  });

  const packed = [
    ...input.pool.filter((g) => used.has(g.id) || usedCoats.has(g.id)),
    ...shoes.filter((g) => usedShoes.has(g.id)),
    ...accessories.filter((g) => days.some((d) => d.accessories.includes(g))),
  ];

  return {
    days,
    laundry,
    packed,
    nights: dates.length - 1,
    shoesRepeat: shoes.length > 0 && shoes.length < dates.length,
  };
}
