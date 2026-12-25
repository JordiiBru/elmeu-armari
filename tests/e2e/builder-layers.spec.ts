import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

// The builder at phone width: a tee under a shirt, trousers, shoes and a
// coat, saved, reloaded and tried again from the saved list. Coming back,
// the stage must hold the same pieces, both layers and the coat, and know
// it is the outfit already saved.
test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });

const garment = (category: string, subtype: string, colour: string) => ({
  category,
  subtype,
  texture: null,
  pattern: null,
  size: null,
  fit: null,
  length: category === "PANTS" ? "LONG" : null,
  seasons: ["ALL_YEAR"],
  colors: [colour],
});

test("a two-layer outfit with a coat comes back whole from the saved list", async ({ page, request, baseURL }) => {
  // The rest of the suite counts what is in the wardrobe: whatever this
  // test adds is deleted again at the end.
  const ids = async () =>
    new Set<string>(((await (await request.get("/api/export")).json()).garments as { id: string }[]).map((g) => g.id));
  const before = await ids();
  try {
    await buildSaveAndTry(page, request);
  } finally {
    for (const id of await ids()) {
      if (!before.has(id)) await request.delete(`/api/garments/${id}`, { headers: { origin: baseURL! } });
    }
  }
});

async function buildSaveAndTry(page: Page, request: APIRequestContext) {
  // Combination 122 is crimson, amber and green: the three clothes share
  // it. Merged, not replaced, so the rest of the suite keeps its wardrobe.
  const imported = await request.post("/api/import?mode=merge", {
    data: {
      version: 3,
      garments: [
        garment("SHIRT", "TEE", "#009087"), // Benzol Green
        garment("SHIRT", "CAMISA", "#cd002d"), // Carmine
        garment("PANTS", "CHINO", "#fac55f"), // Cream Yellow
        garment("SHOES", "SNEAKER", "#ffffff"),
        garment("OUTERWEAR", "COAT", "#d86310"), // English Red
      ],
    },
  });
  expect(imported.ok()).toBe(true);

  await page.goto("/avui");
  const option = (name: RegExp) => page.locator("#combinar").getByRole("button", { name }).first();

  // A plain tap swaps; "+ capa" keeps the tee and puts the shirt over it.
  const layers = async (...names: string[]) => {
    for (const n of names) await expect(page.getByRole("button", { name: `a dalt: ${n}`, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^a dalt: / })).toHaveCount(names.length);
  };
  await option(/^carmine/i).click();
  await option(/^benzol green/i).click();
  await layers("Benzol Green");

  // From another tab the whole box leads back to the tops: a tap anywhere
  // on it must not ask for a layer.
  const add = page.getByRole("button", { name: "afegir una capa" });
  await page.getByRole("button", { name: "pantalons", exact: true }).click();
  await expect(add).toHaveCount(0);
  const box = page.getByRole("button", { name: "a dalt: Benzol Green", exact: true });
  const size = (await box.boundingBox())!;
  await box.click({ position: { x: size.width * 0.75, y: size.height * 0.75 } });
  await expect(box).toHaveAttribute("aria-pressed", "true");
  await option(/^carmine/i).click();
  await layers("Carmine");
  await option(/^benzol green/i).click();

  // By keyboard, focus follows the box into its halves and back.
  await add.press("Enter");
  await expect(page.getByRole("button", { name: "capa", exact: true })).toBeFocused();
  await box.press("Enter");
  await expect(box).toBeFocused();
  await expect(add).toBeVisible();
  await add.click();
  await option(/^carmine/i).click();
  await layers("Benzol Green", "Carmine");

  await page.getByRole("button", { name: "pantalons", exact: true }).click();
  await option(/^cream yellow/i).click();
  await page.getByRole("button", { name: "sabates", exact: true }).click();
  await option(/^white/i).click();
  await page.getByRole("button", { name: "complements", exact: true }).click();
  await option(/^english red/i).click();
  await expect(option(/^english red/i)).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "desar outfit" }).click();
  await expect(page.getByRole("button", { name: /^Obrir l'outfit n\d+$/ })).toBeVisible();

  await page.reload();
  const row = page.locator("li").filter({ hasText: /samarreta · camisa · chino/i }).first();
  await row.getByRole("button", { expanded: false }).first().click();
  await row.getByRole("button", { name: "provar-lo al combinador" }).click();

  await layers("Benzol Green", "Carmine");
  await expect(option(/^english red/i)).toHaveAttribute("aria-pressed", "true");
  // Recognised as saved: its number takes the save button's place.
  await expect(page.getByRole("button", { name: /^Obrir l'outfit n\d+$/ })).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
