import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Category } from "@/lib/prendas/types";

function garment(id: string, category: Category) {
  return { id, category };
}

const events = [
  {
    id: "w1",
    outfitId: "o1",
    date: new Date("2026-08-01T00:00:00.000Z"),
    settledAt: null,
    outfit: {
      garments: [
        { garment: garment("shirt", "SHIRT") },
        { garment: garment("sweater", "SWEATER") },
        { garment: garment("pants", "PANTS") },
      ],
    },
  },
  {
    id: "w2",
    outfitId: "o2",
    date: new Date("2026-08-02T00:00:00.000Z"),
    settledAt: null,
    outfit: {
      // An outfit is clothes only — this one has none, e.g. a bare
      // top-only saved outfit whose other slot was never filled.
      garments: [],
    },
  },
];

const findUnsettledPastWornEvents = vi.fn(async () => events);
const markWornEventSettled = vi.fn(async (id: string) => ({ id }));
const markGarmentsDirty = vi.fn(async (ids: string[]) => ids.length);

vi.mock("@/lib/outfits/repository", () => ({
  createOutfit: vi.fn(),
  findAllOutfits: vi.fn(),
  findOutfitByGarmentsAndPalette: vi.fn(),
  findOutfitById: vi.fn(),
  deleteOutfit: vi.fn(),
  countOutfits: vi.fn(),
  setOutfitFavorite: vi.fn(),
  setWornDay: vi.fn(),
  clearWornDay: vi.fn(),
  findWornEventsInRange: vi.fn(),
  findWornEventForDay: vi.fn(),
  findUnsettledPastWornEvents,
  markWornEventSettled,
}));

vi.mock("@/lib/prendas/service", () => ({
  findGarmentById: vi.fn(),
  markGarmentsDirty,
}));

const { settlePastWornEvents } = await import("@/lib/outfits/service");

beforeEach(() => {
  findUnsettledPastWornEvents.mockClear();
  markWornEventSettled.mockClear();
  markGarmentsDirty.mockClear();
});

describe("settlePastWornEvents", () => {
  it("dirties what one wear soils, and leaves the trousers alone", async () => {
    const count = await settlePastWornEvents("u1");
    expect(count).toBe(2);
    expect(markGarmentsDirty).toHaveBeenCalledTimes(1);
    // Trousers are washable, but wearing them once is not what puts them
    // in the basket — that is a decision you make in Embrutar.
    expect(markGarmentsDirty).toHaveBeenCalledWith("u1", ["shirt", "sweater"]);
  });

  it("skips the dirty call for an outfit with nothing to soil, but still settles it", async () => {
    await settlePastWornEvents("u1");
    expect(markGarmentsDirty).not.toHaveBeenCalledWith("u1", []);
    expect(markWornEventSettled).toHaveBeenCalledWith("u1", "w2");
  });

  it("marks every returned event as settled", async () => {
    await settlePastWornEvents("u1");
    expect(markWornEventSettled).toHaveBeenCalledWith("u1", "w1");
    expect(markWornEventSettled).toHaveBeenCalledTimes(2);
  });

  it("does nothing when there is nothing to settle", async () => {
    findUnsettledPastWornEvents.mockResolvedValueOnce([]);
    const count = await settlePastWornEvents("u1");
    expect(count).toBe(0);
    expect(markGarmentsDirty).not.toHaveBeenCalled();
    expect(markWornEventSettled).not.toHaveBeenCalled();
  });

  it("dirties both top layers of a layered outfit, and never the coat saved with it", async () => {
    findUnsettledPastWornEvents.mockResolvedValueOnce([
      {
        ...events[0],
        id: "w3",
        outfit: {
          garments: [
            { garment: garment("tee", "SHIRT") },
            { garment: garment("camisa", "SHIRT") },
            { garment: garment("pants", "PANTS") },
            { garment: garment("coat", "OUTERWEAR") },
          ],
        },
      },
    ]);
    await settlePastWornEvents("u1");
    expect(markGarmentsDirty).toHaveBeenCalledWith("u1", ["tee", "camisa"]);
  });
});
