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

  const box = (name: string) => page.getByRole("button", { name, exact: true });

  await option(/^carmine/i).click();
  await expect(box("a dalt: Carmine")).toBeVisible();
  // The layer box takes what goes under and leaves the top alone; the piece
  // that is already on is not offered twice.
  const offered = (name: RegExp) => page.locator("#combinar [role=group]").getByRole("button", { name });
  await box("una altra capa").click();
  await expect(offered(/^carmine/i)).toHaveCount(0);
  await option(/^benzol green/i).click();
  await expect(box("a dalt: Carmine")).toBeVisible();
  await expect(box("capa: Benzol Green")).toBeVisible();
  // With the tee under it, the top no longer offers the tee.
  await box("a dalt: Carmine").click();
  await expect(offered(/^carmine/i)).toHaveCount(1);
  await expect(offered(/^benzol green/i)).toHaveCount(0);

  await box("abric").click();
  await option(/^english red/i).click();
  await expect(box("abric: English Red")).toBeVisible();

  // Saving too early says what is missing, inside the screen.
  await box("desar").click();
  await expect(page.getByRole("status").filter({ hasText: "falten pantalons" })).toBeInViewport({ ratio: 1 });

  await box("pantalons").click();
  await option(/^cream yellow/i).click();
  await box("sabates").click();
  await option(/^white/i).click();
  await box("desar").click();
  const open = page.getByRole("button", { name: /^Obrir l'outfit n\d+$/ });
  await expect(open).toBeVisible();

  await page.reload();
  const row = page.locator("li").filter({ hasText: /camisa/i }).filter({ hasText: /chino/i }).first();
  await row.getByRole("button", { expanded: false }).first().click();
  await row.getByRole("button", { name: "provar-lo al combinador" }).click();

  for (const name of ["a dalt: Carmine", "capa: Benzol Green", "abric: English Red"]) await expect(box(name)).toBeVisible();
  // Recognised as saved: its number takes the save button's place.
  await expect(open).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
