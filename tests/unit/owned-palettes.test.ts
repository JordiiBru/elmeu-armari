import { describe, it, expect } from "vitest";
import { ownedPalettes, varied, type Look } from "@/lib/outfits/owned-palettes";
import { allOutfitGroupsForGarment } from "@/lib/outfits/engine";
import { palettes } from "@/lib/colors";
import type { Category, GarmentWithColors } from "@/lib/prendas/types";

// Real Sanzo Wada hexes (see engine.test.ts).
const CRIMSON = "#cd002d";
const AMBER = "#fac55f";
const GREEN = "#009087";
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

const key = (ids: string[]) => [...ids].sort().join(",");

describe("varied", () => {
  const looks: Look[] = [];
  for (let p = 0; p < 4; p++)
    for (let t = 0; t < 10; t++) for (let s = 0; s < 2; s++) looks.push({ ids: [`t${t}`, `p${p}`, `s${s}`], worn: [0] });

  it("keeps every look once, whatever order they arrive in", () => {
    const out = varied(looks);
    expect(out.map((l) => key(l.ids)).sort()).toEqual(looks.map((l) => key(l.ids)).sort());
    expect(varied([...looks].reverse())).toEqual(out);
  });

  it("spends the first ten on ten tops, every pair of trousers and both shoes", () => {
    const first = varied(looks).slice(0, 10).flatMap((l) => l.ids);
    expect(new Set(first.filter((id) => id.startsWith("t"))).size).toBe(10);
    expect(new Set(first.filter((id) => id.startsWith("p"))).size).toBe(4);
    expect(new Set(first.filter((id) => id.startsWith("s"))).size).toBe(2);
  });

  it("opens with the look that wears most of the palette", () => {
    expect(varied([...looks, { ids: ["z1", "z2", "z3"], worn: [0, 1] }])[0].ids).toEqual(["z1", "z2", "z3"]);
  });
});

describe("ownedPalettes", () => {
  const wardrobe = [
    g("shirt", "SHIRT", [CRIMSON]),
    g("shirt2", "SHIRT", [GREEN]),
    g("pants", "PANTS", [AMBER]),
    g("pants2", "PANTS", [GREEN]),
    g("shoes", "SHOES", [GREEN]),
    g("white", "SHOES", [WHITE]),
  ];
  const owned = ownedPalettes(wardrobe, palettes);

  it("holds every look the engine makes, once, under the palette it leads with", () => {
    const expected = new Map(
      wardrobe
        .filter((x) => x.category === "PANTS")
        .flatMap((p) => allOutfitGroupsForGarment(p, wardrobe, palettes))
        .map((group) => [key(group.garments.map((x) => x.id)), group.palettes[0].palette.id]),
    );
    const got = owned.flatMap((p) => p.looks.map((l) => [key(l.ids), p.palette.id] as const));
    expect(got.length).toBeGreaterThan(0);
    expect(got).toHaveLength(expected.size);
    expect(new Map(got)).toEqual(expected);
  });

  it("calls a palette complete only when one look wears all its colours, and puts those first", () => {
    for (const p of owned) {
      const most = Math.max(...p.looks.map((l) => l.worn.length));
      expect(p.worn).toHaveLength(most);
      expect(p.complete).toBe(most === p.palette.colores.length);
    }
    const flags = owned.map((p) => p.complete);
    expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)));
  });

  it("is empty without trousers", () => {
    expect(ownedPalettes(wardrobe.filter((x) => x.category !== "PANTS"), palettes)).toEqual([]);
  });
});
