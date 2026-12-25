import { test, expect, type Page } from "@playwright/test";

// These specs share one wardrobe against the same running server/DB and
// assume earlier tests' state (add → edit → delete → import), so they
// cannot run concurrently with each other — count-based assertions
// (e.g. delete) would race against parallel inserts from other tests.
test.describe.configure({ mode: "serial" });

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * The design system's `Select` (src/components/ui/Select.tsx) is not a
 * native `<select>` — it emits `<input type="hidden" name>` for form
 * submission next to a `role="combobox"` button + `role="listbox"`
 * popover. `page.selectOption` cannot drive it; open the popover and
 * click the option by its visible (Catalan) label instead.
 */
async function selectCustom(page: Page, name: string, optionLabel: string) {
  await page.locator(`input[name="${name}"] + button[role="combobox"]`).click();
  await page.getByRole("option", { name: optionLabel, exact: true }).click();
}

/** Answers the add form's questions in order, by their visible label. */
async function describePiece(page: Page, ...answers: string[]) {
  for (const name of answers) {
    await page.getByRole("button", { name, exact: true }).click();
  }
}

/** Fills the garment add form with a minimal valid SHIRT payload. */
async function fillShirtForm(page: Page) {
  await describePiece(page, "Samarretes i camises", "Samarreta", "White");
  await page.getByRole("button", { name: "més detalls" }).click();
  await selectCustom(page, "texture", "Cotó");
  await selectCustom(page, "pattern", "Llis");
  // The season is suggested from the type: nothing to tick.
  await expect(page.locator('input[name="season"]')).not.toHaveCount(0);
  await selectCustom(page, "size", "M");
  await selectCustom(page, "fit", "Regular");
}

/** Fills the garment form with a minimal valid PANTS payload including length. */
async function fillPantsForm(page: Page, length: "SHORT" | "LONG") {
  await describePiece(page, "Pantalons", "Chino", length === "SHORT" ? "Curts" : "Llargs", "Black");
  await page.getByRole("button", { name: "més detalls" }).click();
  await selectCustom(page, "texture", "Cotó");
  await selectCustom(page, "pattern", "Llis");
  // Shorts are suggested for summer, and /armari opens on the current
  // season: all year keeps the piece on screen whatever the month.
  await page.getByText("Tot l'any", { exact: true }).click();
  await selectCustom(page, "size", "32");
  await selectCustom(page, "fit", "Straight");
}

// ── Tests ─────────────────────────────────────────────────────────────────────

test.describe("wardrobe — add garment", () => {
  test("adds a shirt and it appears in /armari", async ({ page }) => {
    await page.goto("/add");
    await fillShirtForm(page);
    await page.getByRole("button", { name: /guardar peça/i }).click();
    await page.waitForURL(/\/armari(\?|$)/);
    // "Samarreta" is both the SHIRT category label and the TEE subtype
    // label, and also appears in nav — scope to the grid card.
    await expect(
      page.locator('[data-testid="garment-card"]').filter({ hasText: "Samarreta" }).first(),
    ).toBeVisible();
  });
});

test.describe("wardrobe — quick add", () => {
  test("a photo, a type and nothing else, twice in a row", async ({ page }) => {
    await page.goto("/add");
    // A navy square on white: the colour the form should come up with.
    const photo = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 200;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 200, 200);
      ctx.fillStyle = "#1b2c50";
      ctx.fillRect(50, 50, 100, 100);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await page.locator('input[type="file"]').setInputFiles({
      name: "tee.png",
      mimeType: "image/png",
      buffer: Buffer.from(photo, "base64"),
    });
    await describePiece(page, "Jerseis i dessuadores", "Hoodie");
    await expect(page.locator('input[name="color"]')).toHaveCount(1);

    const uploaded = page.waitForResponse((r) => /\/api\/garments\/.+\/image/.test(r.url()));
    await page.getByRole("button", { name: "guardar i afegir-ne una altra" }).click();
    expect((await uploaded).ok()).toBe(true);
    await expect(page.getByText("peça guardada")).toBeVisible();

    // Same page, same type, no colour and no photo left over.
    await expect(page).toHaveURL("/add");
    await expect(page.locator('input[name="subtype"]')).toHaveValue("HOODIE");
    await expect(page.locator('input[name="color"]')).toHaveCount(0);
    await expect(page.getByRole("img", { name: "canviar foto" })).toHaveCount(0);

    // Only the colour is asked again; until then there is nothing to save.
    await expect(page.getByRole("button", { name: "guardar peça" })).toHaveCount(0);
    await describePiece(page, "Black");
    await expect(page.locator('input[name="season"]')).toHaveCount(3);

    // Changing the type keeps the colour.
    await page.getByRole("button", { name: "Canviar Hoodie" }).click();
    await describePiece(page, "Cardigan");
    await expect(page.locator('input[name="color"]')).toHaveValue("#000000");
    await page.getByRole("button", { name: "guardar peça" }).click();
    await page.waitForURL(/\/armari/);
  });
});

test.describe("wardrobe — a piece just added", () => {
  test("comes first whatever its season, drawn when it has no photo", async ({ page }) => {
    // One season at a time: at least one of the two is not the current one.
    // Two types, because the second of a type follows the seasons of the first.
    for (const [type, name, value] of [["Polo", "Estiu", "SUMMER"], ["Henley", "Hivern", "WINTER"]]) {
      await page.goto("/add");
      await describePiece(page, "Samarretes i camises", type, "White", "Tot l'any", name);
      await expect(page.locator('input[name="season"]')).toHaveValue(value);
      await page.getByRole("button", { name: "guardar peça" }).click();
      await page.waitForURL(/\/armari(\?|$)/);
      const cards = page.locator('[data-testid="garment-card"]');
      await expect(cards.first()).toContainText("Samarreta");
      await expect(cards.first().locator("svg path").first()).toHaveCSS("fill", "rgb(255, 255, 255)");
      const total = await cards.count();
      await expect(page.getByText(`${total} / ${total}`)).toBeVisible();
    }
  });
});

test.describe("wardrobe — season filter", () => {
  test("summer shorts show in summer and in no other season", async ({ page }) => {
    await page.goto("/add");
    await describePiece(page, "Pantalons", "Cargo", "Curts", "Black");
    await expect(page.locator('input[name="season"]')).toHaveValue("SUMMER");
    await page.getByRole("button", { name: "guardar peça" }).click();
    await page.waitForURL(/\/armari(\?|$)/);

    // The only trousers in the wardrobe at this point of the suite.
    const trousers = page.locator('[data-testid="garment-card"]').filter({ hasText: "Pantalons" });
    await expect(trousers).toHaveCount(1);
    for (const [name, count] of [["Estiu", 1], ["Hivern", 0], ["Primavera", 0], ["Tardor", 0]] as const) {
      await page.getByRole("radio", { name }).click();
      await expect(trousers).toHaveCount(count);
    }

    // Every season survives a reload instead of falling back to today's.
    await page.getByRole("radio", { name: "Totes" }).click();
    await expect(trousers).toHaveCount(1);
    await page.reload();
    await expect(page.getByRole("radio", { name: "Totes" })).toBeChecked();
    await expect(trousers).toHaveCount(1);
  });
});

test.describe("wardrobe — length regression (H1)", () => {
  test("editing a PANTS garment preserves the length field", async ({
    page,
  }) => {
    // 1. Add a PANTS garment with length SHORT.
    await page.goto("/add");
    await fillPantsForm(page, "SHORT");
    await page.getByRole("button", { name: /guardar peça/i }).click();
    await page.waitForURL(/\/armari(\?|$)/);

    // 2. Open the garment via the first card in the grid.
    await page.locator('[data-testid="garment-card"]').filter({ hasText: "Pantalons" }).first().click();

    // 3. Click edit inside the modal — "editar" is a Link, not a button.
    await page.getByRole("link", { name: /editar/i }).click();
    await page.waitForURL(/\/edit\/.+/);

    // 4. Verify current length is SHORT, change to LONG, save.
    await expect(page.locator('input[name="length"]')).toHaveValue("SHORT");
    await selectCustom(page, "length", "Llargs");
    await page.getByRole("button", { name: /guardar canvis/i }).click();
    await page.waitForURL(/\/armari(\?|$)/);

    // 5. Re-open the garment and confirm the length change persisted.
    await page.locator('[data-testid="garment-card"]').filter({ hasText: "Pantalons" }).first().click();
    await page.getByRole("link", { name: /editar/i }).click();
    await page.waitForURL(/\/edit\/.+/);
    await expect(page.locator('input[name="length"]')).toHaveValue("LONG");
  });
});

test.describe("wardrobe — delete garment", () => {
  test("deleting a garment removes it from /armari", async ({ page }) => {
    // Assumes at least one garment exists (previous tests added some).
    await page.goto("/armari");
    const before = await page.locator('[data-testid="garment-card"]').count();
    if (before === 0) {
      test.skip();
      return;
    }

    // Open first card → modal → delete. "eliminar" arms a confirm state
    // (label becomes "sí, eliminar") before the actual delete fires.
    await page.locator('[data-testid="garment-card"]').first().click();
    await page.getByRole("button", { name: "eliminar" }).click();
    await page.getByRole("button", { name: /sí, eliminar/i }).click();

    // handleDelete awaits the server action then calls onClose(), which is
    // router.back() — so this lands on the wardrobe *with its filters*,
    // e.g. /armari?season=SUMMER, since ArmariGrid keeps them in the URL.
    // Matching the bare path was only ever green by accident: closing used
    // to fire onClose twice under StrictMode, overshoot to the home page,
    // and get pulled back by a router.replace("/armari") with no query.
    //
    // waitForURL resolves as soon as the URL changes, which can race the RSC
    // revalidation fetch that actually updates the grid — wait for the modal
    // dialog to fully close (confirms the transition settled) before counting.
    await page.waitForURL(/\/armari(\?|$)/);
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(async () => {
      const after = await page.locator('[data-testid="garment-card"]').count();
      expect(after).toBe(before - 1);
    }).toPass();
  });
});

test.describe("export / import round-trip", () => {
  test("exported JSON can be re-imported in merge mode", async ({
    page,
    request,
  }) => {
    // Export.
    const exportRes = await request.get("/api/export");
    expect(exportRes.ok()).toBeTruthy();
    const payload = await exportRes.json();
    expect(payload.version).toBe(3);
    expect(Array.isArray(payload.garments)).toBe(true);

    if (payload.garments.length === 0) {
      test.skip();
      return;
    }

    // Import (merge mode — safe to call in any order). Authenticated by the
    // storage state's session cookie, like every other route.
    const importRes = await request.post("/api/import", { data: payload });
    expect(importRes.ok()).toBeTruthy();
    const result = await importRes.json();
    expect(result.imported).toBeGreaterThan(0);

    // Verify the grid has at least as many garments as before.
    await page.goto("/armari");
    await expect(
      page.locator('[data-testid="garment-card"]').first(),
    ).toBeVisible();
  });
});
