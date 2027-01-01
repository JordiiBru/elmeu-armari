import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { findAllOutfits, toSavedOutfit } from "@/lib/outfits/service";
import { findAllGarments } from "@/lib/prendas/service";
import { filterGarments } from "@/lib/prendas/filtering";
import { getCurrentSeason } from "@/lib/prendas/season";
import { EXTRA_CATEGORIES, type GarmentWithColors } from "@/lib/prendas/types";
import { collectLooks, discoverFeed } from "@/lib/outfits/discover";
import { dayToISO, today } from "@/lib/outfits/week";
import { palettes } from "@/lib/colors";
import { DiscoverFeed, type DiscoverRow } from "@/components/DiscoverFeed";
import { EmptyState, PageContainer, SectionHeader } from "@/components/ui";
import { requireUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** What a wardrobe with no look is missing, named so it can be added. */
function missing(pool: GarmentWithColors[]): "noPants" | "noShoes" | "noTop" | "noMatch" {
  const has = (...cats: string[]) => pool.some((g) => cats.includes(g.category));
  if (!has("PANTS")) return "noPants";
  if (!has("SHIRT", "SWEATER")) return "noTop";
  if (!has("SHOES")) return "noShoes";
  return "noMatch";
}

/**
 * "Descobreix": every look the wardrobe can already make, a screen each,
 * a palette per row. The same defaults as the builder on `/avui` (this
 * season, clean), without its toggles: it is a way in, not a search.
 *
 * Everything is worked out here, once: the looks travel to the browser
 * as indices into the pieces they use, which go once.
 */
export default async function DescobrirPage() {
  const t = await getTranslations("discover");
  const userId = await requireUserId();
  const [garments, outfits] = await Promise.all([findAllGarments(userId), findAllOutfits(userId)]);

  const pool = filterGarments(
    garments.filter((g) => !EXTRA_CATEGORIES.has(g.category)),
    { season: getCurrentSeason(), cleanOnly: true },
  );
  const feed = discoverFeed(collectLooks(pool, palettes), dayToISO(today()));

  if (feed.length === 0) {
    const reason = missing(pool);
    return (
      <PageContainer width="wide">
        <SectionHeader title={t("title")} />
        <EmptyState
          title={t(`empty.${reason}`)}
          action={
            <Link
              href="/armari"
              className="font-serif italic type-small text-text-secondary hover:text-text-primary transition-colors duration-[var(--duration-base)]"
            >
              {t("goToArmari")}
            </Link>
          }
        />
      </PageContainer>
    );
  }

  const paletteById = new Map(palettes.map((p) => [p.id, p]));
  const used = [...new Set(feed.flatMap((row) => row.looks.flatMap((look) => look.ids)))];
  const index = new Map(used.map((id, i) => [id, i]));
  const byId = new Map(pool.map((g) => [g.id, g]));
  const rows: DiscoverRow[] = feed.map((row) => ({
    palette: paletteById.get(row.paletteId)!,
    looks: row.looks.map((look) => look.ids.map((id) => index.get(id)!)),
  }));
  // A look is yours already when a saved outfit wears exactly its clothes,
  // under whatever palette and with whatever accessories.
  const savedClothes = outfits.map((o) =>
    toSavedOutfit(o)
      .garments.map((g) => g.id)
      .sort()
      .join(","),
  );

  return (
    <>
      <h1 className="sr-only">{t("title")}</h1>
      <DiscoverFeed pieces={used.map((id) => byId.get(id)!)} rows={rows} savedClothes={savedClothes} />
    </>
  );
}
