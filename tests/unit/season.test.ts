import { describe, it, expect } from "vitest";
import { getCurrentSeason } from "@/lib/prendas/season";

describe("getCurrentSeason", () => {
  it.each([
    ["2026-02-28", "WINTER"],
    ["2026-03-01", "SPRING"],
    ["2026-06-01", "SUMMER"],
    ["2026-09-01", "AUTUMN"],
    ["2026-12-01", "WINTER"],
  ])("%s is %s", (day, season) => {
    expect(getCurrentSeason(new Date(`${day}T00:00:00Z`))).toBe(season);
  });
});
