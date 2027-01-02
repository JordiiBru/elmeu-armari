"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import type { GapFill } from "@/lib/outfits/palette-gaps";
import { OutfitCollage } from "./OutfitTile";
import { Heading, Icon, Sheet, Stack } from "@/components/ui";

export interface Gap {
  hex: string;
  name: string;
  fills: GapFill[];
}

/** The colours a palette lacks, on its large chip. One opens what you could
 * buy in it, as the outfits it would make. */
export function PaletteGaps({ gaps }: { gaps: Gap[] }) {
  const t = useTranslations("ownedPalettes");
  const tLabel = useTranslations("labels");
  const [open, setOpen] = useState<Gap | null>(null);
  return (
    <>
      <span className="flex flex-col pt-2">
        {gaps.map((gap) => (
          <button
            key={gap.hex}
            type="button"
            onClick={() => setOpen(gap)}
            className="flex min-h-11 items-center gap-2 border-t border-black/10 text-left text-sm font-medium outline-none focus-visible:ring-1 focus-visible:ring-black"
          >
            <span aria-hidden className="h-4 w-4 flex-shrink-0 border border-black/10" style={{ backgroundColor: gap.hex }} />
            <span className="min-w-0 flex-1">{t("missing", { colour: gap.name })}</span>
            <Icon name="chevron-right" size={14} />
          </button>
        ))}
      </span>
      {/* Out of the chip: inside it the sheet inherits the ink of the white
          paper, which is unreadable in dark mode. */}
      {open && createPortal(
        <Sheet
          onClose={() => setOpen(null)}
          size="lg"
          label={t("missing", { colour: open.name })}
          header={
            <div className="flex items-center gap-3">
              <span aria-hidden className="h-10 w-10 flex-shrink-0 border border-border" style={{ backgroundColor: open.hex }} />
              <h2 className="font-serif type-subtitle leading-snug">{open.name}</h2>
            </div>
          }
        >
          {open.fills.map((fill) => (
            <Stack key={fill.category} as="section" gap={3}>
              <Heading level="title" as="h3">
                {tLabel(`category.${fill.category}`)}
              </Heading>
              <div className="grid grid-cols-2 gap-4">
                {fill.looks.map((look, i) => (
                  <OutfitCollage
                    key={i}
                    garments={look.garments}
                    accessories={look.accessories}
                    sizes="(min-width: 640px) 8rem, 24vw"
                    className="aspect-[4/5] w-full"
                  />
                ))}
              </div>
            </Stack>
          ))}
        </Sheet>,
        document.body,
      )}
    </>
  );
}
