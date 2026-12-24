"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import PaletteSheet from "@/components/PaletteSheet";
import { Input, Card, Text, EmptyState } from "@/components/ui";

type ColorEntry = {
  index: number;
  name: string;
  hex: string;
  combinations: number[];
};

type Palette = {
  id: number;
  colors: { hex: string; name: string | null }[];
};

export default function PaletaBrowser({
  colors,
  palettesById,
}: {
  colors: ColorEntry[];
  palettesById: Record<number, Palette>;
}) {
  const t = useTranslations("paleta");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ColorEntry | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return colors;
    return colors.filter(
      (c) => c.name.toLowerCase().includes(q) || c.hex.toLowerCase().includes(q),
    );
  }, [colors, query]);

  return (
    <>
      <div className="mb-10">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
        />
        {query.trim() !== "" && (
          <div className="flex items-baseline justify-between pt-2">
            <span className="type-caption tabular-nums">
              {t("count", { shown: filtered.length, total: colors.length })}
            </span>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t("noResults")}
          hint={t("noResultsHint")}
        />
      ) : (
        <div className="grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 md:gap-x-6 md:gap-y-9">
          {filtered.map((c) => (
            <Card
              key={c.index}
              as="button"
              interactive="clickable"
              type="button"
              onClick={() => setSelected(c)}
            >
              <div
                className="aspect-square w-full transition-transform duration-[var(--duration-slow)] ease-[var(--ease-standard)] group-hover:-translate-y-1 group-active:translate-y-0"
                style={{ backgroundColor: c.hex }}
              />
              <Text as="span" className="block pt-2 font-serif type-small leading-tight break-words">
                {c.name}
              </Text>
            </Card>
          ))}
        </div>
      )}

      {selected && (
        <PaletteSheet
          color={selected}
          palettes={selected.combinations
            .map((id) => palettesById[id])
            .filter(Boolean)}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
