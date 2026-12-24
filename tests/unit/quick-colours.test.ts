import { describe, it, expect } from "vitest";
import { QUICK_COLOURS } from "@/lib/colors/quick";
import { anchorFor } from "@/lib/outfits/engine";
import { isHex } from "@/lib/prendas/validation";

describe("quick colours", () => {
  // Two swatches read as the same dictionary colour would be one choice
  // drawn twice, and one with no reading would never combine with anything.
  it("are each a different colour of the dictionary", () => {
    expect(QUICK_COLOURS.every(isHex)).toBe(true);
    const names = QUICK_COLOURS.map((hex) => anchorFor(hex)?.canonical.name);
    expect(names).not.toContain(undefined);
    expect(new Set(names).size, names.join()).toBe(QUICK_COLOURS.length);
  });
});
