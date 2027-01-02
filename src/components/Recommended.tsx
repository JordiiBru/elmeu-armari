"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Purchase } from "@/lib/outfits/purchases";
import { nameOf } from "@/lib/colors";
import { ColourChip } from "./ColourChip";
import { OutfitCollage } from "./OutfitTile";
import { Button, Sheet } from "@/components/ui";

/** Purchases shown at first, and added per "veure'n més". */
const PAGE = 6;

/** What to buy, as colour chips: the piece, its colour, and under it the
 * palettes it closes. One opens the outfits it would make. */
export function Recommended({ purchases }: { purchases: Purchase[] }) {
  const t = useTranslations("compra");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<Purchase | null>(null);
  const colour = (p: Purchase) => nameOf(p.hex) ?? p.hex.toUpperCase();

  return (
    <div className="flex flex-col gap-6">
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6">
        {purchases.slice(0, shown).map((p) => (
          <li key={`${p.category}-${p.hex}`}>
            <button
              type="button"
              onClick={() => setOpen(p)}
              className="block h-full w-full outline-none transition-transform duration-[var(--duration-base)] ease-[var(--ease-standard)] hover:-translate-y-0.5 focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background motion-reduce:transition-none"
            >
              <ColourChip hex={p.hex} name={t(`category.${p.category}`)} note={colour(p)} shape="aspect-[4/3]">
                <span aria-hidden className="mt-auto flex flex-col gap-1 px-2 pb-2.5">
                  {p.closes.map((palette) => (
                    <span key={palette.id} className="flex h-3 w-full">
                      {palette.colores.map((hex, i) => (
                        <span key={i} className="flex-1" style={{ backgroundColor: hex }} />
                      ))}
                    </span>
                  ))}
                </span>
              </ColourChip>
            </button>
          </li>
        ))}
      </ul>
      {shown < purchases.length && (
        <Button
          type="button"
          variant="secondary"
          onClick={() => setShown((n) => n + PAGE)}
          className="w-full sm:w-auto sm:min-w-48 sm:self-center"
        >
          {t("suggest.more")}
        </Button>
      )}

      {open && (
        <Sheet
          onClose={() => setOpen(null)}
          size="lg"
          label={`${t(`category.${open.category}`)}, ${colour(open)}`}
          header={
            <div className="flex items-center gap-3">
              <span aria-hidden className="h-11 w-11 flex-shrink-0 border border-border" style={{ backgroundColor: open.hex }} />
              <div className="min-w-0">
                <h2 className="font-serif type-subtitle leading-snug first-letter:uppercase">{t(`category.${open.category}`)}</h2>
                <p className="type-small text-text-secondary">{colour(open)}</p>
              </div>
            </div>
          }
        >
          <div className="grid grid-cols-2 gap-4">
            {open.looks.map((look, i) => (
              <OutfitCollage
                key={i}
                garments={look.garments}
                accessories={look.accessories}
                sizes="(min-width: 640px) 8rem, 24vw"
                className="aspect-[4/5] w-full"
              />
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}
