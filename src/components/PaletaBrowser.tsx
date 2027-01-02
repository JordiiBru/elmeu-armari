"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import PaletteSheet from "@/components/PaletteSheet";
import { ColourChip } from "@/components/ColourChip";
import { Input, EmptyState } from "@/components/ui";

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
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 md:gap-5 lg:grid-cols-6">
          {filtered.map((c) => (
            <button
              key={c.index}
              type="button"
              onClick={() => setSelected(c)}
              className="outline-none transition-transform duration-[var(--duration-base)] ease-[var(--ease-standard)] hover:-translate-y-0.5 focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background motion-reduce:transition-none"
            >
              <ColourChip hex={c.hex} name={c.name} note={c.hex.toUpperCase()} />
            </button>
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
