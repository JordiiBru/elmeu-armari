"use client";

import { useTranslations } from "next-intl";
import { Sheet, Text, Stack } from "@/components/ui";

type Palette = {
  id: number;
  colors: { hex: string; name: string | null }[];
};

type Color = {
  index: number;
  name: string;
  hex: string;
  combinations: number[];
};

export default function PaletteSheet({
  color,
  palettes,
  onClose,
}: {
  color: Color;
  palettes: Palette[];
  onClose: () => void;
}) {
  const t = useTranslations("paleta");

  return (
    <Sheet
      onClose={onClose}
      size="xl"
      fill
      label={t("sheetLabel", { color: color.name })}
      media={<div className="h-full w-full" style={{ backgroundColor: color.hex }} />}
      mediaHeight="h-24 sm:h-32"
      header={
        <Stack gap={1}>
          <h2 className="type-title-xl">{color.name}</h2>
          <Text variant="mono" tone="secondary" as="p">
            {color.hex.toUpperCase()}
          </Text>
        </Stack>
      }
    >
      {palettes.length === 0 ? (
        <Text italic tone="secondary" className="font-serif text-center py-8">
          {t("sheetEmpty")}
        </Text>
      ) : (
        <div className="flex flex-col divide-y divide-border">
          {palettes.map((p) => (
            <SheetPaletteRow key={p.id} palette={p} highlightHex={color.hex} />
          ))}
        </div>
      )}
    </Sheet>
  );
}

function SheetPaletteRow({
  palette,
  highlightHex,
}: {
  palette: Palette;
  highlightHex: string;
}) {
  const t = useTranslations("paleta");
  const hi = highlightHex.toLowerCase();
  return (
    <article className="flex flex-col gap-3 py-6">
      {/* The strip shares the width whatever it holds: six fixed swatches
          were wider than a phone. */}
      <div aria-hidden className="flex h-20 w-full md:h-24">
        {palette.colors.map((c, i) => (
          <span key={i} className="flex-1" style={{ backgroundColor: c.hex }} />
        ))}
      </div>
      <div className="flex items-baseline justify-between gap-4">
        {/* In the strip's order, the colour you came from in full ink. */}
        <p className="min-w-0 font-serif type-small leading-snug text-text-secondary">
          {palette.colors.map((c, i) => (
            <span key={i}>
              {i > 0 && " · "}
              <span className={c.hex.toLowerCase() === hi ? "text-text-primary" : undefined}>
                {c.name ?? t("unnamed")}
              </span>
            </span>
          ))}
        </p>
        <Text variant="caption" tabular className="flex-shrink-0">
          n{String(palette.id).padStart(3, "0")}
        </Text>
      </div>
    </article>
  );
}
