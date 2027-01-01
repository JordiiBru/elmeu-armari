import { useTranslations } from "next-intl";
import type { SanzoPalette } from "@/lib/outfits/types";
import { paletteColors } from "@/lib/colors";

/**
 * A palette as a printed colour chip: the colours on top, a white margin
 * with its number and names under them. White in both themes, on purpose:
 * it is paper, and a colour is only judged against white.
 *
 * The block holds only the colours the wardrobe wears. One it lacks is
 * named in the margin beside a small swatch: drawn inside the block, at
 * any height, it read as one more colour you have.
 */
export function PaletteChip({
  palette,
  worn,
  large = false,
}: {
  palette: SanzoPalette;
  worn: number[];
  large?: boolean;
}) {
  const t = useTranslations("ownedPalettes");
  const colors = paletteColors(palette);
  const owned = colors.filter((_, i) => worn.includes(i));
  const missing = colors.filter((_, i) => !worn.includes(i));
  const small = large ? "text-sm" : "text-[0.6875rem]";
  return (
    <span className="flex h-full w-full flex-col bg-white text-[#1a1917] shadow-[var(--shadow-2)]">
      <span aria-hidden className={`flex w-full ${large ? "h-[30svh] min-h-44" : "aspect-square"}`}>
        {owned.map((c) => (
          <span key={c.hex} className="flex-1" style={{ backgroundColor: c.hex }} />
        ))}
      </span>
      <span className={`flex flex-1 flex-col ${large ? "gap-1 px-4 pt-3 pb-4" : "gap-0.5 px-2.5 pt-2 pb-3"}`}>
        <span className={`font-medium tabular-nums leading-tight ${large ? "text-2xl" : "text-base"}`}>
          {String(palette.id).padStart(3, "0")}
        </span>
        <span className={`leading-snug ${small}`}>{owned.map((c) => c.name ?? c.hex).join(", ")}</span>
        {missing.length > 0 && (
          <span className={`mt-auto flex flex-col gap-1 pt-2 leading-snug ${small}`}>
            {missing.map((c) => (
              <span key={c.hex} className="flex items-start gap-1.5">
                <span
                  aria-hidden
                  className={`mt-[0.1em] flex-shrink-0 ${large ? "h-4 w-4" : "h-3 w-3"}`}
                  style={{ backgroundColor: c.hex, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.12)" }}
                />
                <span className="text-[#6f6a63]">{t("missing", { colour: c.name ?? c.hex })}</span>
              </span>
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
