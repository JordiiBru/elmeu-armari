"use client";

import { useTranslations } from "next-intl";
import type { SanzoPalette, SavedOutfit } from "@/lib/outfits/types";
import { isWearable } from "@/lib/bugaderia/laundry";
import { stageOrder } from "@/lib/outfits/layers";
import { OutfitCollage, outfitSubtitle, paletteName, pieceLabel } from "./OutfitTile";
import { PieceThumb } from "./PieceThumb";
import { Button, Icon, Text, TextButton } from "@/components/ui";

/**
 * A saved outfit as one row, opened in place to its pieces and palette.
 * Reading a look never leaves the list; the sheet is only for putting it
 * on a day, which needs the accessories and a date.
 */
export function SavedOutfitRow({
  outfit,
  palette,
  number,
  isToday,
  open,
  onToggle,
  onToggleFavorite,
  onWear,
  onTry,
}: {
  outfit: SavedOutfit;
  palette: SanzoPalette | null;
  /** Catalogue number, already padded. */
  number: string;
  isToday: boolean;
  open: boolean;
  onToggle: () => void;
  onToggleFavorite: () => void;
  onWear: () => void;
  onTry: () => void;
}) {
  const t = useTranslations("outfits");
  const tBuilder = useTranslations("builder");
  const tLabel = useTranslations("labels");
  const marks = [isToday ? t("today") : null, isWearable(outfit) ? null : t("inBasket")].filter(Boolean);

  return (
    <li className="border-b border-border">
      <div className="flex items-center">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-4 py-3 text-left outline-none focus-visible:ring-1 focus-visible:ring-focus-ring"
        >
          <OutfitCollage
            garments={outfit.garments}
            accessories={outfit.accessories}
            sizes="40px"
            className="h-20 w-16 flex-shrink-0"
          />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="line-clamp-2 font-serif lowercase leading-snug">
              {outfitSubtitle(tLabel, outfit) || outfit.name}
            </span>
            {palette && (
              <span aria-hidden className="flex h-2 w-full max-w-40 overflow-hidden">
                {palette.colores.map((hex, i) => (
                  <span key={i} className="flex-1" style={{ backgroundColor: hex }} />
                ))}
              </span>
            )}
            <Text variant="caption" tone="secondary" tabular as="span">
              {[`n${number}`, ...marks].join(" · ")}
            </Text>
          </span>
          <Icon
            name="chevron-down"
            size={16}
            className={`flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
        {/* A sibling, not a child: a button cannot hold another one. */}
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={outfit.favorite ? t("unfavorite") : t("favorite")}
          aria-pressed={outfit.favorite}
          className="ml-1 inline-flex min-h-11 min-w-11 flex-shrink-0 items-center justify-center text-text-primary outline-none focus-visible:ring-1 focus-visible:ring-focus-ring"
        >
          <Icon name="star" size={16} className={outfit.favorite ? "fill-current" : ""} />
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-4 pt-1 pb-6">
          <Text variant="small" italic tone="secondary" as="p">
            {paletteName(palette)}
          </Text>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
            {stageOrder(outfit.garments, outfit.accessories).map((g) => (
              <li key={g.id} className="min-w-0">
                <span role="img" aria-label={pieceLabel(tLabel, g)} className="block">
                  <PieceThumb
                    garment={g}
                    thumb
                    loading="lazy"
                    sizes="120px"
                    className="aspect-[3/4] w-full border border-border"
                  />
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button type="button" onClick={onWear}>
              {tBuilder("chooseDay")}
            </Button>
            <TextButton type="button" tone="secondary" onClick={onTry}>
              {t("tryInBuilder")}
            </TextButton>
          </div>
        </div>
      )}
    </li>
  );
}
