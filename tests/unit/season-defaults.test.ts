import { describe, it, expect } from "vitest";
import { suggestSeasons, toggleSeason, type SeasonPrecedent } from "@/lib/prendas/season-defaults";
import { CATEGORIES, SEASONS, SUBTYPES_BY_CATEGORY } from "@/lib/prendas/types";
import type { Season } from "@/lib/prendas/types";

const tee = (seasons: Season[], length: string | null = null): SeasonPrecedent => ({
  category: "SHIRT",
  subtype: "TEE",
  length,
  seasons,
});
const askTee = { category: "SHIRT", subtype: "TEE", length: "" } as const;

describe("seasons suggested for a new piece", () => {
  it("has an answer for every type in an empty wardrobe", () => {
    for (const category of CATEGORIES) {
      for (const subtype of SUBTYPES_BY_CATEGORY[category]) {
        const got = suggestSeasons([], { category, subtype, length: "LONG" });
        expect(got.length, `${category} ${subtype}`).toBeGreaterThan(0);
        expect(got.every((s) => SEASONS.includes(s))).toBe(true);
      }
    }
  });

  it("says nothing until the type is known, and the length for trousers", () => {
    expect(suggestSeasons([], { category: "", subtype: "", length: "" })).toEqual([]);
    expect(suggestSeasons([], { category: "SHIRT", subtype: "", length: "" })).toEqual([]);
    expect(suggestSeasons([], { category: "PANTS", subtype: "CHINO", length: "" })).toEqual([]);
  });

  it("tells shorts from trousers", () => {
    const long: SeasonPrecedent = { category: "PANTS", subtype: "CHINO", length: "LONG", seasons: ["WINTER"] };
    expect(suggestSeasons([long], { category: "PANTS", subtype: "CHINO", length: "SHORT" })).toEqual(["SUMMER"]);
    expect(suggestSeasons([long], { category: "PANTS", subtype: "CHINO", length: "LONG" })).toEqual(["WINTER"]);
  });

  it("follows what the person usually chooses, whatever the order or the sleeve", () => {
    const past = [tee(["WINTER"]), tee(["SUMMER", "SPRING"]), tee(["SPRING", "SUMMER"], "SHORT_SLEEVE")];
    expect([...suggestSeasons(past, askTee)].sort()).toEqual(["SPRING", "SUMMER"]);
  });

  it("gives a tie to the newest piece", () => {
    expect(suggestSeasons([tee(["SUMMER"]), tee(["ALL_YEAR"])], askTee)).toEqual(["SUMMER"]);
  });
});

describe("tapping a season", () => {
  it("turns one on and off", () => {
    expect(toggleSeason([], "SUMMER")).toEqual(["SUMMER"]);
    expect(toggleSeason(["SPRING", "SUMMER"], "SPRING")).toEqual(["SUMMER"]);
  });

  it("reads all year as the four", () => {
    expect(toggleSeason(["ALL_YEAR"], "WINTER")).toEqual(["SPRING", "SUMMER", "AUTUMN"]);
    expect(toggleSeason(["SPRING", "SUMMER", "AUTUMN"], "WINTER")).toEqual(["ALL_YEAR"]);
    expect(toggleSeason(["SUMMER"], "ALL_YEAR")).toEqual(["ALL_YEAR"]);
    expect(toggleSeason(["ALL_YEAR"], "ALL_YEAR")).toEqual([]);
  });
});
