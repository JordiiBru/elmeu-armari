"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { saveOutfitAction } from "@/app/outfits/actions";
import type { SanzoPalette } from "@/lib/outfits/types";
import type { GarmentWithColors } from "@/lib/prendas/types";
import { OutfitCollage, paletteName, pieceLabel } from "./OutfitTile";
import { Button, Icon, Sheet, useToast } from "@/components/ui";

/** Outfits shown at first, and added per "veure'n més". */
const PAGE = 10;

const clothesKey = (garments: GarmentWithColors[]) =>
  garments
    .map((g) => g.id)
    .sort()
    .join(",");

/** The outfits of one palette, ten at a time. One opens large, to save it
 * or take it to the builder. */
export function PaletteLooks({
  palette,
  pieces,
  looks,
  savedClothes,
}: {
  palette: SanzoPalette;
  pieces: GarmentWithColors[];
  /** Each look as indices into `pieces`. */
  looks: number[][];
  savedClothes: string[];
}) {
  const t = useTranslations("ownedPalettes");
  const tLabel = useTranslations("labels");
  const toast = useToast();
  const [shown, setShown] = useState(PAGE);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [saved, setSaved] = useState(() => new Set(savedClothes));
  const [pending, startTransition] = useTransition();

  const garmentsOf = (look: number[]) => look.map((i) => pieces[i]);
  const describe = (garments: GarmentWithColors[]) => garments.map((g) => pieceLabel(tLabel, g)).join(" · ");
  const open = openIndex === null ? null : garmentsOf(looks[openIndex]);
  const isSaved = open !== null && saved.has(clothesKey(open));

  const save = (garments: GarmentWithColors[]) =>
    startTransition(async () => {
      try {
        await saveOutfitAction(
          palette.id,
          garments.map((g) => g.id),
        );
        setSaved((prev) => new Set(prev).add(clothesKey(garments)));
      } catch {
        toast.show(t("saveFailed"), "danger");
      }
    });

  return (
    <>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6 lg:grid-cols-4">
        {looks.slice(0, shown).map((look, i) => {
          const garments = garmentsOf(look);
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => setOpenIndex(i)}
                aria-label={describe(garments)}
                className="relative block w-full outline-none focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
              >
                <OutfitCollage garments={garments} sizes="(min-width: 640px) 10rem, 24vw" className="aspect-[4/5] w-full" />
                {saved.has(clothesKey(garments)) && (
                  <span className="absolute top-1.5 right-1.5 inline-flex bg-elevated p-1 text-text-primary">
                    <Icon name="check" size={12} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {shown < looks.length && (
        <Button
          type="button"
          variant="secondary"
          onClick={() => setShown((n) => n + PAGE)}
          className="w-full sm:w-auto sm:min-w-48 sm:self-center"
        >
          {t("more")}
        </Button>
      )}

      {open && (
        <Sheet
          onClose={() => setOpenIndex(null)}
          size="lg"
          label={describe(open)}
          header={
            <div className="flex flex-col gap-3">
              <span aria-hidden className="flex h-3 w-full max-w-48">
                {palette.colores.map((hex, i) => (
                  <span key={i} className="flex-1" style={{ backgroundColor: hex }} />
                ))}
              </span>
              <h2 className="font-serif type-subtitle leading-snug">{paletteName(palette)}</h2>
            </div>
          }
          footer={
            <div className="grid grid-cols-[2fr_3fr] gap-2">
              {isSaved ? (
                <span className="inline-flex h-11 items-center justify-center gap-2 border border-border type-caption-strong text-text-secondary">
                  <Icon name="check" size={12} />
                  {t("saved")}
                </span>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-11"
                  onClick={() => save(open)}
                  loading={pending}
                  loadingText={t("saving")}
                >
                  {t("save")}
                </Button>
              )}
              <Link
                href={`/avui?provar=${open.map((g) => g.id).join(",")}&paleta=${palette.id}`}
                className="inline-flex h-11 items-center justify-center bg-text-primary px-3 type-caption-strong text-text-inverse outline-none transition-colors duration-[var(--duration-base)] hover:bg-interactive-hover focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
              >
                {t("toBuilder")}
              </Link>
            </div>
          }
        >
          <OutfitCollage garments={open} thumb={false} sizes="(min-width: 640px) 16rem, 50vw" className="h-[52dvh] w-full flex-shrink-0" />
        </Sheet>
      )}
    </>
  );
}
