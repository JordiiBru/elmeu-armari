import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

// "Descobreix" at phone width: the first look can be saved, is still
// marked saved after a reload (the order is the day's, so it is the same
// screen), and opens in the builder as the outfit already saved.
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

test("a look from the feed is saved and opens in the builder", async ({ page, request, baseURL }) => {
  const ids = async () =>
    new Set<string>(((await (await request.get("/api/export")).json()).garments as { id: string }[]).map((g) => g.id));
  const before = await ids();
  try {
    await saveAndOpen(page, request);
  } finally {
    for (const id of await ids()) {
      if (!before.has(id)) await request.delete(`/api/garments/${id}`, { headers: { origin: baseURL! } });
    }
  }
});

async function saveAndOpen(page: Page, request: APIRequestContext) {
  // Combination 122: crimson, amber and green.
  const imported = await request.post("/api/import?mode=merge", {
    data: {
      version: 3,
      garments: [
        garment("SHIRT", "CAMISA", "#cd002d"),
        garment("PANTS", "CHINO", "#fac55f"),
        garment("SHOES", "SNEAKER", "#009087"),
      ],
    },
  });
  expect(imported.ok()).toBe(true);

  await page.goto("/descobrir");
  const first = page.locator("main section").first().locator(".snap-x > div").first();
  await expect(first.getByRole("heading", { level: 2 })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);

  await first.getByRole("button", { name: "desar", exact: true }).click();
  await expect(first.getByText("desat", { exact: true })).toBeVisible();

  await page.reload();
  await expect(first.getByText("desat", { exact: true })).toBeVisible();

  await first.getByRole("link", { name: /al combinador/ }).click();
  await page.waitForURL((u) => u.pathname === "/avui" && u.searchParams.has("provar"));
  // The stage holds the look under the palette it was saved with, so the
  // builder offers the saved outfit instead of saving it again.
  await expect(page.getByRole("button", { name: /^Obrir l'outfit n\d+/ })).toBeVisible();
}
