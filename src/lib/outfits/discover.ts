import type { GarmentWithColors } from "@/lib/prendas/types";
import type { SanzoPalette } from "./types";
import { allOutfitGroupsForGarment } from "./engine";

/**
 * "Descobreix": every outfit the wardrobe can already make, one per
 * screen, a palette per row. Pure, so the feed is the same all day and
 * another one tomorrow.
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
  /** The palette the engine leads with for these pieces. */
  paletteId: number;
}

export interface FeedRow {
  paletteId: number;
  /** The first one is what the vertical swipe lands on. */
  looks: Look[];
}

/** Every look the pool makes, one entry per set of pieces, under its
 * primary palette. */
export function collectLooks(pool: GarmentWithColors[], palettes: SanzoPalette[]): Look[] {
  const byKey = new Map<string, Look>();
  for (const pants of pool) {
    if (pants.category !== "PANTS") continue;
    for (const group of allOutfitGroupsForGarment(pants, pool, palettes)) {
      const ids = group.garments.map((g) => g.id);
      const key = [...ids].sort().join(",");
      if (byKey.has(key) || group.palettes.length === 0) continue;
      byKey.set(key, { ids, paletteId: group.palettes[0].palette.id });
    }
  }
  return [...byKey.values()];
}

const piecesKey = (look: Look) => [...look.ids].sort().join(",");

/** A fixed order before shuffling, so the feed depends on the seed and
 * the looks, never on the order they arrived in. */
function byPieces(a: Look, b: Look): number {
  const ka = piecesKey(a);
  const kb = piecesKey(b);
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}

/** FNV-1a: a seed string (the day) to 32 bits. */
function hash(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: small, fast, and the same sequence for the same seed. */
function random(seed: string): () => number {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], next: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Pieces two looks share: the same trousers, top or shoes on the next
 * screen reads as the same outfit again. */
function shared(a: Look | null, b: Look): number {
  if (!a) return 0;
  const own = new Set(a.ids);
  return b.ids.reduce((n, id) => n + (own.has(id) ? 1 : 0), 0);
}

/** Index of the look that shares least with `previous`; the earliest one
 * on a tie, so the seeded order decides. */
function leastShared(looks: Look[], previous: Look | null): number {
  let best = 0;
  let bestScore = Infinity;
  for (let i = 0; i < looks.length; i++) {
    const score = shared(previous, looks[i]);
    if (score < bestScore) {
      best = i;
      bestScore = score;
      if (score === 0) break;
    }
  }
  return best;
}

/** A row in the order it is swiped: each look the one sharing least with
 * the look before it, starting from `lead`. */
function orderRow(looks: Look[], lead: number): Look[] {
  const left = [...looks];
  const out = left.splice(lead, 1);
  while (left.length > 0) out.push(left.splice(leastShared(left, out[out.length - 1]), 1)[0]);
  return out;
}

/**
 * The feed: one row per palette, so every palette shows a look before any
 * palette shows a second one (that is the horizontal swipe). Palettes are
 * shuffled by the seed, then each next row is the first one whose best
 * look shares least with the look just above it, and that look leads it.
 * Inside a row, each look shares least with the one before.
 */
export function discoverFeed(looks: Look[], seed: string): FeedRow[] {
  const next = random(seed);
  const byPalette = new Map<number, Look[]>();
  for (const look of looks) {
    const row = byPalette.get(look.paletteId) ?? [];
    row.push(look);
    byPalette.set(look.paletteId, row);
  }
  const remaining = shuffle(
    [...byPalette.keys()].sort((a, b) => a - b),
    next,
  ).map((paletteId) => ({ paletteId, looks: shuffle(byPalette.get(paletteId)!.sort(byPieces), next) }));

  const feed: FeedRow[] = [];
  let above: Look | null = null;
  while (remaining.length > 0) {
    let pick = 0;
    let lead = 0;
    let bestScore = Infinity;
    for (let r = 0; r < remaining.length && bestScore > 0; r++) {
      const i = leastShared(remaining[r].looks, above);
      const score = shared(above, remaining[r].looks[i]);
      if (score < bestScore) {
        pick = r;
        lead = i;
        bestScore = score;
      }
    }
    const [row] = remaining.splice(pick, 1);
    const ordered = orderRow(row.looks, lead);
    feed.push({ paletteId: row.paletteId, looks: ordered });
    above = ordered[0];
  }
  return feed;
}
