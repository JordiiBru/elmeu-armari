import { describe, it, expect } from "vitest";
import { generateOutfitGroupsForGarment, matchPieces, paletteSetFor } from "@/lib/outfits/engine";
import {
  EMPTY_PICKS,
  alivePalettes,
  allPicked,
  buildState,
  completingAccessories,
  nextSlot,
  picksFromOutfit,
  savedContaining,
  scoreOptions,
  slotOf,
  togglePick,
  toggleTop,
  type Picks,
} from "@/lib/outfits/builder";
import { coatLast, layerOf, sortLayers, stageOrder } from "@/lib/outfits/layers";
import { outfitKey } from "@/lib/outfits/key";
import { palettes } from "@/lib/colors";
import { VOCABULARY_THRESHOLD } from "@/lib/outfits/color-matching";
import type { Category, GarmentWithColors } from "@/lib/prendas/types";
import type { SavedOutfit } from "@/lib/outfits/types";

// Real Sanzo Wada hexes (see engine.test.ts): combination 122 is crimson
// + amber + green, so a shirt, trousers and shoes can each take one.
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

const shirt = g("shirt", "SHIRT", [CRIMSON]);
const sweater = g("sweater", "SWEATER", [RUST]);
const pants = g("pants", "PANTS", [AMBER]);
const shoes = g("shoes", "SHOES", [WHITE]);
const greenBag = g("bag", "ACCESSORI", [GREEN]);
const ring = g("ring", "ACCESSORI", []);
const coat = g("coat", "OUTERWEAR", [GREEN]);

function sub(id: string, category: Category, subtype: string, hexes: string[]): GarmentWithColors {
  return { ...g(id, category, hexes), subtype };
}
const tee = sub("tee", "SHIRT", "TEE", [WHITE]);
const polo = sub("polo", "SHIRT", "POLO", [WHITE]);
const camisa = sub("camisa", "SHIRT", "CAMISA", [CRIMSON]);
const camisa2 = sub("camisa2", "SHIRT", "CAMISA", [CRIMSON]);
const overshirt = sub("overshirt", "SHIRT", "OVERSHIRT", [CRIMSON]);
const jumper = sub("jumper", "SWEATER", "PULLOVER", [RUST]);
const ids = (xs: GarmentWithColors[]) => xs.map((x) => x.id);

describe("engine helpers for the builder", () => {
  it("reads an accessory's palettes, which the generator never does", () => {
    const set = paletteSetFor(greenBag);
    expect(set).toBeInstanceOf(Set);
    expect((set as Set<number>).size).toBeGreaterThan(0);
  });

  it("treats white as a wildcard and a colourless piece as unmatched", () => {
    expect(paletteSetFor(shoes)).toBe("any");
    expect(paletteSetFor(ring)).toBeNull();
  });

  it("scores hand-picked pieces exactly as the generator scores the same group", () => {
    const { groups } = generateOutfitGroupsForGarment(shirt, [shirt, pants, shoes], palettes, 60);
    const generated = groups.find((x) => x.garments.length === 3);
    expect(generated).toBeDefined();
    const matched = matchPieces([shirt, pants, shoes], palettes);
    expect(matched.map((m) => m.palette.id)).toEqual(generated!.palettes.map((m) => m.palette.id));
    expect(matched[0].totalDistance).toBeCloseTo(generated!.palettes[0].totalDistance);
  });

  it("lets a colourless accessory ride along without changing the palette", () => {
    const without = matchPieces([shirt, pants, shoes], palettes);
    const withRing = matchPieces([shirt, pants, shoes, ring], palettes);
    expect(withRing.map((m) => m.palette.id)).toEqual(without.map((m) => m.palette.id));
  });
});

describe("builder slots and picks", () => {
  it("puts a sweater and a shirt in the same top box, and a coat with the accessories", () => {
    expect(slotOf("SHIRT")).toBe("TOP");
    expect(slotOf("SWEATER")).toBe("TOP");
    expect(slotOf("OUTERWEAR")).toBe("ACCESSORIES");
  });

  it("swaps a tee for a sweater in one tap, as before layers, and empties it on a second tap", () => {
    let picks = togglePick(EMPTY_PICKS, shirt);
    picks = togglePick(picks, sweater);
    expect(picks.TOP.map((x) => x.id)).toEqual(["sweater"]);
    picks = togglePick(picks, sweater);
    expect(picks.TOP).toEqual([]);
  });

  it("adds accessories one by one and removes them on a second tap", () => {
    let picks = togglePick(EMPTY_PICKS, greenBag);
    picks = togglePick(picks, ring);
    expect(picks.ACCESSORIES.map((a) => a.id)).toEqual(["bag", "ring"]);
    picks = togglePick(picks, greenBag);
    expect(picks.ACCESSORIES.map((a) => a.id)).toEqual(["ring"]);
  });

  it("moves to the next empty required slot, then to accessories", () => {
    expect(nextSlot({ ACCESSORIES: [], TOP: [shirt] })).toBe("PANTS");
    expect(nextSlot({ ACCESSORIES: [], TOP: [shirt], PANTS: pants, SHOES: shoes })).toBe("ACCESSORIES");
  });
});

describe("builder palettes", () => {
  it("leaves every palette open while only wildcards are picked", () => {
    expect(alivePalettes([shoes, ring])).toBeNull();
  });

  it("names what is missing and only matches once two coloured pieces share a palette", () => {
    const one = buildState({ ACCESSORIES: [], TOP: [shirt] }, palettes);
    expect(one.missing).toEqual(["PANTS", "SHOES"]);
    expect(one.matches).toEqual([]);
    const full = buildState({ ACCESSORIES: [], TOP: [shirt], PANTS: pants, SHOES: shoes }, palettes);
    expect(full.missing).toEqual([]);
    expect(full.matches.length).toBeGreaterThan(0);
  });

  it("judges a top against the other slots, not against the top already picked", () => {
    const picks: Picks = { ACCESSORIES: [], TOP: [shirt], PANTS: pants };
    const scored = scoreOptions([shirt, sweater], picks, "TOP", palettes.length);
    const own = scored.find((s) => s.garment.id === "shirt")!;
    expect(own.fits).toBe(true);
    // Its count is the palettes the trousers leave it, not shirt ∩ shirt.
    const loose = (x: GarmentWithColors) => paletteSetFor(x, VOCABULARY_THRESHOLD) as Set<number>;
    const expected = [...loose(shirt)].filter((id) => loose(pants).has(id)).length;
    expect(own.palettes).toBe(expected);
  });

  it("still offers a piece that closes every palette, last", () => {
    // Crimson and amber together leave no palette with Vandyke Brown in it,
    // even at the loose threshold the builder counts with. (A grey shoe
    // would not do here: it is a wildcard and fits any palette.)
    const picks: Picks = { ACCESSORIES: [], TOP: [shirt], PANTS: pants };
    const brown = g("brown-shoes", "SHOES", ["#513412"]);
    const amberShoes = g("amber-shoes", "SHOES", [AMBER]);
    const scored = scoreOptions([brown, amberShoes], picks, "SHOES", palettes.length);
    expect(scored.map((s) => [s.garment.id, s.fits])).toEqual([
      ["amber-shoes", true],
      ["brown-shoes", false],
    ]);
  });

  it("marks the accessory that brings a missing palette colour in", () => {
    const picks: Picks = { ACCESSORIES: [], TOP: [shirt], PANTS: pants, SHOES: shoes };
    const state = buildState(picks, palettes);
    // Combination 122 (crimson, amber, green) leads, its green unworn.
    const withGreen = state.matches.find((m) => m.palette.id === 122);
    expect(withGreen).toBeDefined();
    const completing = completingAccessories(picks, withGreen, [greenBag, ring], palettes);
    expect(completing.has("bag")).toBe(true);
    expect(completing.has("ring")).toBe(false);
  });
});

describe("builder and saved outfits", () => {
  const saved = (id: string, garments: GarmentWithColors[], accessories: GarmentWithColors[] = []): SavedOutfit => ({
    id,
    name: id,
    paletteId: 122,
    favorite: true,
    createdAt: new Date(0),
    garments,
    accessories,
    wornEvents: [],
  });

  it("narrows the collection to outfits wearing every picked piece, accessories included", () => {
    const a = saved("a", [shirt, pants, shoes], [greenBag]);
    const b = saved("b", [shirt, pants, shoes]);
    const c = saved("c", [sweater, pants, shoes]);
    expect(savedContaining([a, b, c], EMPTY_PICKS).map((o) => o.id)).toEqual(["a", "b", "c"]);
    expect(savedContaining([a, b, c], { ACCESSORIES: [], TOP: [shirt] }).map((o) => o.id)).toEqual(["a", "b"]);
    expect(savedContaining([a, b, c], { ACCESSORIES: [greenBag], TOP: [] }).map((o) => o.id)).toEqual(["a"]);
  });

  it("rebuilds every layer and the coat of a saved outfit, inside first", () => {
    const layered = saved("l", [sweater, shirt, pants, shoes], [coat, greenBag]);
    const picks = picksFromOutfit(layered);
    expect(picks.TOP.map((x) => x.id)).toEqual(["shirt", "sweater"]);
    expect(picks.PANTS?.id).toBe("pants");
    expect(picks.ACCESSORIES.map((a) => a.id)).toEqual(["bag"]);
    expect(picks.OUTER?.id).toBe("coat");
  });

  it("recognises a reloaded two-layer outfit with its coat as the one saved", () => {
    const layered = saved("l", [sweater, shirt, pants, shoes], [coat]);
    const savedKey = outfitKey([...layered.garments, ...layered.accessories].map((x) => x.id), 122);
    const picks = picksFromOutfit(layered);
    expect(outfitKey(allPicked(picks).map((x) => x.id), 122)).toBe(savedKey);
    expect(savedContaining([layered], picks).map((o) => o.id)).toEqual(["l"]);
  });

  it("keeps the key of an outfit saved before coats could join it", () => {
    // The key is the sorted ids and the palette, and a look without a coat
    // has nothing new in it: an existing outfit is still found.
    const plain = saved("p", [shirt, pants, shoes], [greenBag]);
    const picks = picksFromOutfit(plain);
    expect(picks.OUTER).toBeUndefined();
    expect(outfitKey(allPicked(picks).map((x) => x.id), 122)).toBe(
      outfitKey(["shirt", "pants", "shoes", "bag"], 122),
    );
  });
});

describe("top layers", () => {
  it("orders tops from the inside out: tee and polo, shirt, overshirt, sweater", () => {
    expect([tee, polo, camisa, overshirt, jumper].map(layerOf)).toEqual([0, 0, 1, 2, 3]);
    expect(ids(sortLayers([jumper, overshirt, camisa, tee]))).toEqual(["tee", "camisa", "overshirt", "jumper"]);
    expect(layerOf(pants)).toBeNull();
  });

  it("puts a top that goes under the one on inside it", () => {
    expect(ids(toggleTop([jumper], tee))).toEqual(["tee", "jumper"]);
    expect(ids(toggleTop([camisa], tee))).toEqual(["tee", "camisa"]);
    expect(ids(toggleTop([overshirt], camisa))).toEqual(["camisa", "overshirt"]);
  });

  it("replaces the outer layer with a top that goes over it or on the same layer", () => {
    // Tee then sweater costs one tap, as it did before there were layers.
    expect(ids(toggleTop([tee], jumper))).toEqual(["jumper"]);
    expect(ids(toggleTop([tee], polo))).toEqual(["polo"]);
    // Never two shirts.
    expect(ids(toggleTop([camisa], camisa2))).toEqual(["camisa2"]);
    expect(ids(toggleTop([tee, camisa], camisa2))).toEqual(["tee", "camisa2"]);
  });

  it("with two on, replaces the layer on the new piece's side and never both", () => {
    expect(ids(toggleTop([tee, camisa], jumper))).toEqual(["tee", "jumper"]);
    expect(ids(toggleTop([tee, jumper], camisa))).toEqual(["camisa", "jumper"]);
    expect(ids(toggleTop([camisa, jumper], polo))).toEqual(["polo", "jumper"]);
  });

  it("takes off only the layer that is tapped", () => {
    expect(ids(toggleTop([tee, jumper], tee))).toEqual(["jumper"]);
    expect(ids(toggleTop([tee, jumper], jumper))).toEqual(["tee"]);
  });

  it("holds at most two layers, inside first and of different layers, whatever is tapped", () => {
    const tops = [tee, polo, camisa, camisa2, overshirt, jumper];
    // Every sequence of three taps from every start: the invariant holds
    // and a tap that is not a removal never leaves the box empty.
    for (const a of tops)
      for (const b of tops)
        for (const c of tops) {
          let layers: GarmentWithColors[] = [];
          for (const t of [a, b, c]) {
            const before = layers;
            layers = toggleTop(layers, t);
            const removed = before.some((x) => x.id === t.id);
            if (!removed) expect(layers.length).toBeGreaterThan(0);
            if (removed) expect(layers.length).toBe(before.length - 1);
            expect(layers.length).toBeLessThanOrEqual(2);
            expect(ids(sortLayers(layers))).toEqual(ids(layers));
            expect(new Set(layers.map(layerOf)).size).toBe(layers.length);
          }
        }
  });

  it("judges a top with the outer layer it would go under", () => {
    const picks: Picks = { TOP: [jumper], PANTS: pants, ACCESSORIES: [] };
    const [scored] = scoreOptions([camisa], picks, "TOP", palettes.length);
    const loose = (x: GarmentWithColors) => paletteSetFor(x, VOCABULARY_THRESHOLD) as Set<number>;
    const expected = [...loose(camisa)].filter((id) => loose(pants).has(id) && loose(jumper).has(id)).length;
    expect(scored.palettes).toBe(expected);
  });

  it("is reached from any piece: a top added after trousers and shoes", () => {
    let picks: Picks = togglePick(EMPTY_PICKS, pants);
    picks = togglePick(picks, shoes);
    picks = togglePick(picks, jumper);
    picks = togglePick(picks, tee);
    expect(ids(picks.TOP)).toEqual(["tee", "jumper"]);
    expect(buildState(picks, palettes).missing).toEqual([]);
  });
});

describe("the coat", () => {
  const look: Picks = { TOP: [shirt], PANTS: pants, SHOES: shoes, ACCESSORIES: [] };

  it("is one at a time, and a second tap takes it off", () => {
    const other = g("coat2", "OUTERWEAR", [AMBER]);
    let picks = togglePick(look, coat);
    expect(picks.OUTER?.id).toBe("coat");
    picks = togglePick(picks, other);
    expect(picks.OUTER?.id).toBe("coat2");
    expect(picks.ACCESSORIES).toEqual([]);
    expect(togglePick(picks, other).OUTER).toBeUndefined();
  });

  it("never narrows, closes or changes the palette (#177)", () => {
    const brownCoat = g("brown-coat", "OUTERWEAR", ["#513412"]);
    const without = buildState(look, palettes);
    const withIt = buildState({ ...look, OUTER: brownCoat }, palettes);
    expect(withIt.matches.map((m) => m.palette.id)).toEqual(without.matches.map((m) => m.palette.id));
    expect(withIt.open).toBe(without.open);
  });

  it("is saved with the outfit: it is part of what is picked, not of the palette's pieces", () => {
    const picks = { ...look, OUTER: coat };
    expect(ids(allPicked(picks))).toEqual(["shirt", "pants", "shoes", "coat"]);
  });

  it("comes after every accessory, and one that does not go is still offered", () => {
    const brownCoat = g("brown-coat", "OUTERWEAR", ["#513412"]);
    const brownBag = g("brown-bag", "ACCESSORI", ["#513412"]);
    const scored = scoreOptions([brownCoat, coat, greenBag, brownBag], look, "ACCESSORIES", palettes.length);
    expect(ids(scored.map((s) => s.garment))).toEqual(["bag", "brown-bag", "coat", "brown-coat"]);
    const brown = scored.find((s) => s.garment.id === "brown-coat")!;
    expect(brown.fits).toBe(false);
  });

  it("never counts as completing the palette", () => {
    const withGreen = buildState(look, palettes).matches.find((m) => m.palette.id === 122);
    expect(completingAccessories(look, withGreen, [coat, greenBag], palettes).has("coat")).toBe(false);
  });

  it("is drawn last in the fourth box, after the accessories, like the builder lists it", () => {
    expect(ids(coatLast([coat, greenBag, ring]))).toEqual(["bag", "ring", "coat"]);
    expect(ids(stageOrder([jumper, tee, pants], [coat, greenBag]))).toEqual(["tee", "jumper", "pants", "bag", "coat"]);
  });
});
