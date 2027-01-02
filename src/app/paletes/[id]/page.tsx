import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PaletteChip } from "@/components/PaletteChip";
import { paletteColors } from "@/lib/colors";
import { PaletteGaps } from "@/components/PaletteGaps";
import { PaletteLooks } from "@/components/PaletteLooks";
import { PieceThumb } from "@/components/PieceThumb";
import { fillsFor } from "@/lib/outfits/palette-gaps";
import { PageContainer, Stack } from "@/components/ui";
import { findAllOutfits, toSavedOutfit } from "@/lib/outfits/service";
import { requireUserId } from "@/lib/auth/session";
import { loadOwnedPalettes } from "../wardrobe";

export const dynamic = "force-dynamic";

/** One palette: its chip, large, and the outfits that wear it. */
export default async function PaletaPropiaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await requireUserId();
  const [{ garments, pool, owned }, outfits] = await Promise.all([loadOwnedPalettes(userId), findAllOutfits(userId)]);
  const entry = owned.find((p) => String(p.palette.id) === id);
  if (!entry) notFound();

  const t = await getTranslations("ownedPalettes");
  const colors = paletteColors(entry.palette);
  const colourName = (i: number) => colors[i].name ?? colors[i].hex.toUpperCase();
  const gaps = entry.missing.map((i) => ({
    hex: colors[i].hex,
    name: colourName(i),
    fills: fillsFor(entry, i, pool),
  }));
  const anywhere = new Map(garments.map((g) => [g.id, g]));

  // The looks travel as indices into the pieces they use, sent once.
  const used = [...new Set(entry.looks.flatMap((l) => l.ids))];
  const index = new Map(used.map((g, i) => [g, i]));
  const byId = new Map(pool.map((g) => [g.id, g]));
  // Yours already when a saved outfit wears exactly these clothes, under
  // whatever palette and with whatever accessories.
  const savedClothes = outfits.map((o) =>
    toSavedOutfit(o)
      .garments.map((g) => g.id)
      .sort()
      .join(","),
  );

  return (
    <PageContainer width="wide">
      <h1 className="sr-only">{entry.palette.nombre}</h1>
      <Stack gap={6} className="pt-2">
        <PaletteChip id={entry.palette.id} colors={colors} missing={entry.missing} large>
          {gaps.length > 0 && <PaletteGaps gaps={gaps} />}
        </PaletteChip>
        {entry.elsewhere.map(({ index: i, ids }) => (
          <div key={i} className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 type-small">
              <span aria-hidden className="h-4 w-4 border border-border" style={{ backgroundColor: colors[i].hex }} />
              {t("elsewhere", { colour: colourName(i) })}
            </span>
            {ids.map((g) => (
              <Link
                key={g}
                href={`/armari/${g}`}
                aria-label={t("elsewhere", { colour: colourName(i) })}
                className="outline-none focus-visible:ring-1 focus-visible:ring-focus-ring"
              >
                <PieceThumb garment={anywhere.get(g)!} thumb sizes="3rem" className="h-16 w-12" />
              </Link>
            ))}
          </div>
        ))}
        <PaletteLooks
          palette={entry.palette}
          pieces={used.map((g) => byId.get(g)!)}
          looks={entry.looks.map((l) => l.ids.map((g) => index.get(g)!))}
          savedClothes={savedClothes}
        />
      </Stack>
    </PageContainer>
  );
}
