import { describe, it, expect } from "vitest";
import { collectLooks, discoverFeed, type Look } from "@/lib/outfits/discover";
import { allOutfitGroupsForGarment } from "@/lib/outfits/engine";
import { palettes } from "@/lib/colors";
import type { Category, GarmentWithColors } from "@/lib/prendas/types";

// Real Sanzo Wada hexes (see engine.test.ts).
const CRIMSON = "#cd002d";
const AMBER = "#fac55f";
const GREEN = "#009087";
const RUST = "#d86310";
const WHITE = "#ffffff";

function g(id: string, category: Category, hexes: string[]): GarmentWithColors {
  return {
    id,
    category,
    texture: "COTTON",
    pattern: "PLAIN",
    fit: null,
    subtype: null,
    size: null,
    length: null,
    cropped: false,
    notes: null,
    image: null,
    dirtySince: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    colors: hexes.map((hex, i) => ({ id: `${id}-c${i}`, hex })),
    seasons: [],
  };
}

/** A synthetic wardrobe: `p` trousers, `t` tops and `s` shoes, every
 * combination a look, spread over `palettes` palettes. */
function grid(p: number, t: number, s: number, paletteCount: number): Look[] {
  const looks: Look[] = [];
  let n = 0;
  for (let i = 0; i < p; i++)
    for (let j = 0; j < t; j++)
      for (let k = 0; k < s; k++) looks.push({ ids: [`t${j}`, `p${i}`, `s${k}`], paletteId: (n++ % paletteCount) + 1 });
  return looks;
}

const key = (look: Look) => [...look.ids].sort().join(",");

describe("discoverFeed", () => {
  const looks = grid(4, 6, 3, 7);

  it("shows every look exactly once, one row per palette", () => {
    const feed = discoverFeed(looks, "2027-01-01");
    const shown = feed.flatMap((row) => row.looks.map(key));
    expect(shown.sort()).toEqual(looks.map(key).sort());
    expect(new Set(feed.map((r) => r.paletteId)).size).toBe(feed.length);
    expect(feed).toHaveLength(7);
    for (const row of feed) for (const look of row.looks) expect(look.paletteId).toBe(row.paletteId);
  });

  it("is the same for the same seed and another order for another", () => {
    const a = discoverFeed(looks, "2027-01-01");
    expect(discoverFeed(looks, "2027-01-01")).toEqual(a);
    expect(discoverFeed(looks, "2027-01-02")).not.toEqual(a);
  });

  it("does not depend on the order the looks arrive in", () => {
    expect(discoverFeed([...looks].reverse(), "x")).toEqual(discoverFeed(looks, "x"));
  });

  it("never puts the same piece on two screens in a row when it can avoid it", () => {
    for (const seed of ["a", "b", "c", "2027-01-01"]) {
      const feed = discoverFeed(looks, seed);
      // Down: the look each row opens with.
      for (let i = 1; i < feed.length; i++) {
        const above = new Set(feed[i - 1].looks[0].ids);
        expect(feed[i].looks[0].ids.filter((id) => above.has(id))).toEqual([]);
      }
      // Sideways, while the row still has a look with nothing in common.
      for (const row of feed) {
        for (let i = 1; i < row.looks.length; i++) {
          const before = new Set(row.looks[i - 1].ids);
          const avoidable = row.looks.slice(i).some((l) => l.ids.every((id) => !before.has(id)));
          if (avoidable) expect(row.looks[i].ids.filter((id) => before.has(id))).toEqual([]);
        }
      }
    }
  });

  it("shares as little as possible when every look shares something", () => {
    // One pair of trousers and one pair of shoes: every look repeats two.
    const feed = discoverFeed(grid(1, 5, 1, 2), "seed");
    for (const row of feed)
      for (let i = 1; i < row.looks.length; i++) expect(row.looks[i].ids[0]).not.toBe(row.looks[i - 1].ids[0]);
  });

  it("is empty for no looks", () => {
    expect(discoverFeed([], "seed")).toEqual([]);
  });
});

describe("collectLooks", () => {
  const wardrobe = [
    g("shirt", "SHIRT", [CRIMSON]),
    g("shirt2", "SHIRT", [GREEN]),
    g("sweater", "SWEATER", [RUST]),
    g("pants", "PANTS", [AMBER]),
    g("pants2", "PANTS", [GREEN]),
    g("shoes", "SHOES", [WHITE]),
    g("bag", "ACCESSORI", [GREEN]),
    g("coat", "OUTERWEAR", ["#513412"]),
  ];

  it("is every look the engine makes around each pair of trousers, once", () => {
    const looks = collectLooks(wardrobe, palettes);
    const expected = new Set(
      wardrobe
        .filter((x) => x.category === "PANTS")
        .flatMap((p) => allOutfitGroupsForGarment(p, wardrobe, palettes))
        .map((group) => group.garments.map((x) => x.id).sort().join(",")),
    );
    expect(looks.length).toBeGreaterThan(0);
    expect(new Set(looks.map(key))).toEqual(expected);
    expect(looks).toHaveLength(expected.size);
  });

  it("keeps to clothes: trousers, shoes and a top, never a coat or an accessory", () => {
    const byId = new Map(wardrobe.map((x) => [x.id, x]));
    for (const look of collectLooks(wardrobe, palettes)) {
      const cats = look.ids.map((id) => byId.get(id)!.category);
      expect(cats.filter((c) => c === "PANTS")).toHaveLength(1);
      expect(cats.filter((c) => c === "SHOES")).toHaveLength(1);
      expect(cats.some((c) => c === "SHIRT" || c === "SWEATER")).toBe(true);
      expect(cats).not.toContain("OUTERWEAR");
      expect(cats).not.toContain("ACCESSORI");
    }
  });

  it("files a look under the palette the engine leads with", () => {
    const pants = wardrobe.find((x) => x.id === "pants")!;
    const groups = allOutfitGroupsForGarment(pants, wardrobe, palettes);
    const looks = new Map(collectLooks(wardrobe, palettes).map((l) => [key(l), l]));
    for (const group of groups) {
      expect(looks.get(group.garments.map((x) => x.id).sort().join(","))?.paletteId).toBe(group.palettes[0].palette.id);
    }
  });

  it("is empty without trousers", () => {
    expect(collectLooks(wardrobe.filter((x) => x.category !== "PANTS"), palettes)).toEqual([]);
  });
});
