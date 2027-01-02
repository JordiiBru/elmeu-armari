"use client";

import { useTranslations } from "next-intl";
import { PaletteChip } from "@/components/PaletteChip";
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
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {palettes.map((p) => (
            <li key={p.id}>
              <PaletteChip id={p.id} colors={p.colors} highlight={color.hex} />
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
