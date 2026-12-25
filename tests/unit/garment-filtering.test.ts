import { describe, it, expect } from "vitest";
import { filterGarments } from "@/lib/prendas/filtering";
import type { Category, GarmentWithColors, Season } from "@/lib/prendas/types";

function garment(
  id: string,
  category: Category,
  opts: { length?: string | null; seasons?: Season[]; dirtySince?: Date } = {},
): GarmentWithColors {
  return {
    id,
    category,
    texture: null,
    pattern: null,
    size: null,
    subtype: null,
    length: opts.length ?? null,
    fit: null,
    cropped: false,
    notes: null,
    image: null,
    dirtySince: opts.dirtySince ?? null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    colors: [],
    seasons: (opts.seasons ?? []).map((season, i) => ({ id: `${id}-s${i}`, season })),
  };
}

const ids = (garments: GarmentWithColors[]) => garments.map((g) => g.id);

describe("filterGarments", () => {
  const coat = garment("coat", "OUTERWEAR", { seasons: ["AUTUMN", "WINTER"] });
  const shorts = garment("shorts", "PANTS", { length: "SHORT", seasons: ["SUMMER"] });
  const jeans = garment("jeans", "PANTS", { length: "LONG", seasons: ["ALL_YEAR"] });
  const wardrobe = [shorts, coat, jeans];

  it("returns everything, in order, when nothing is asked", () => {
    expect(ids(filterGarments(wardrobe, {}))).toEqual(["shorts", "coat", "jeans"]);
  });

  it.each([
    ["SPRING", ["jeans"]],
    ["SUMMER", ["shorts", "jeans"]],
    ["AUTUMN", ["coat", "jeans"]],
    ["WINTER", ["coat", "jeans"]],
  ] as [Season, string[]][])("keeps only what is worn in %s, shorts included", (season, expected) => {
    expect(ids(filterGarments(wardrobe, { season }))).toEqual(expected);
  });

  it("narrows by category and season together", () => {
    expect(ids(filterGarments(wardrobe, { category: "PANTS", season: "WINTER" }))).toEqual(["jeans"]);
  });

  it("leaves the basket out when only clean pieces count", () => {
    const worn = garment("worn", "SHIRT", { seasons: ["ALL_YEAR"], dirtySince: new Date(0) });
    expect(ids(filterGarments([worn, jeans], { cleanOnly: true }))).toEqual(["jeans"]);
    expect(ids(filterGarments([worn, jeans], {}))).toEqual(["worn", "jeans"]);
  });
});
