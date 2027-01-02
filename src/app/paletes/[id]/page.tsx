import { notFound } from "next/navigation";
import { PaletteChip } from "@/components/PaletteChip";
import { paletteColors } from "@/lib/colors";
import { PaletteLooks } from "@/components/PaletteLooks";
import { PageContainer, Stack } from "@/components/ui";
import { findAllOutfits, toSavedOutfit } from "@/lib/outfits/service";
import { requireUserId } from "@/lib/auth/session";
import { loadOwnedPalettes } from "../wardrobe";

export const dynamic = "force-dynamic";

/** One palette: its chip, large, and the outfits that wear it. */
export default async function PaletaPropiaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await requireUserId();
  const [{ pool, owned }, outfits] = await Promise.all([loadOwnedPalettes(userId), findAllOutfits(userId)]);
  const entry = owned.find((p) => String(p.palette.id) === id);
  if (!entry) notFound();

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
        <PaletteChip id={entry.palette.id} colors={paletteColors(entry.palette)} missing={entry.missing} large />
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
