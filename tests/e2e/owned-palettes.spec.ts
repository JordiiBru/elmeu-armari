import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

// The palettes of the wardrobe at phone width: from the home page to the
// chips, into one, an outfit saved there and opened in the builder.
test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });

const garment = (category: string, subtype: string, colour: string, season = "ALL_YEAR") => ({
  category,
  subtype,
  texture: null,
  pattern: null,
  size: null,
  fit: null,
  length: category === "PANTS" ? "LONG" : null,
  seasons: [season],
  colors: [colour],
});

test("a palette opens its outfits, and one is saved and taken to the builder", async ({ page, request, baseURL }) => {
  const ids = async () =>
    new Set<string>(((await (await request.get("/api/export")).json()).garments as { id: string }[]).map((g) => g.id));
  const before = await ids();
  try {
    await walk(page, request);
  } finally {
    for (const id of await ids()) {
      if (!before.has(id)) await request.delete(`/api/garments/${id}`, { headers: { origin: baseURL! } });
    }
  }
});

async function walk(page: Page, request: APIRequestContext) {
  // Combination 122: crimson, amber and green. Summer and winter together:
  // palettes are read from the whole wardrobe, whatever today's season is.
  const imported = await request.post("/api/import?mode=merge", {
    data: {
      version: 3,
      garments: [
        garment("SHIRT", "CAMISA", "#cd002d", "SUMMER"),
        garment("PANTS", "CHINO", "#fac55f", "WINTER"),
        garment("SHOES", "SNEAKER", "#009087"),
      ],
    },
  });
  expect(imported.ok()).toBe(true);

  await page.goto("/");
  await page.getByRole("navigation").getByRole("link", { name: "Paletes", exact: true }).click();
  await page.waitForURL("**/paletes");
  await page.getByRole("link", { name: /^122/ }).click();
  await page.waitForURL("**/paletes/122");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);

  await page.getByRole("button", { name: /camisa · chino/i }).first().click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "desar", exact: true }).click();
  await expect(sheet.getByText("desat", { exact: true })).toBeVisible();

  await sheet.getByRole("link", { name: "al combinador" }).click();
  await page.waitForURL((u) => u.pathname === "/avui" && u.searchParams.has("provar"));
  // Under the palette it was saved with, so the builder knows it.
  await expect(page.getByRole("button", { name: /^Obrir l'outfit n\d+/ })).toBeVisible();
}
