import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CHIP_PAPER, CHIP_QUIET } from "./ColourChip";

/**
 * A palette as a printed colour chip: its colours, always whole, and a
 * white margin with its number and names under them.
 *
 * With `missing`, the names are the colours the wardrobe has, and each one
 * it lacks gets a line of its own with its swatch: what is left to fill. The
 * block itself never changes, so a palette of three always reads as three.
 */
export function PaletteChip({
  id,
  colors,
  missing: gaps = [],
  highlight,
  large = false,
  children,
}: {
  id: number;
  colors: { hex: string; name: string | null }[];
  /** The colours the wardrobe lacks, by position. */
  missing?: number[];
  /** The colour this palette was reached from, in full ink. */
  highlight?: string;
  large?: boolean;
  /** Stands in for the lines of missing colours, where they do something. */
  children?: ReactNode;
}) {
  const t = useTranslations("ownedPalettes");
  const owned = colors.filter((_, i) => !gaps.includes(i));
  const missing = colors.filter((_, i) => gaps.includes(i));
  const small = large ? "text-sm" : "text-[0.6875rem]";
  return (
    <span className={`${CHIP_PAPER} h-full`}>
      <span aria-hidden className={`flex w-full border-b border-black/10 ${large ? "h-[30svh] min-h-44" : "aspect-square"}`}>
        {colors.map((c, i) => (
          <span
            key={i}
            className="flex-1"
            style={{ backgroundColor: c.hex }}
          />
        ))}
      </span>
      <span className={`flex flex-1 flex-col ${large ? "gap-1 px-4 pt-3 pb-4" : "gap-0.5 px-2.5 pt-2 pb-3"}`}>
        <span className={`font-medium tabular-nums leading-tight ${large ? "text-2xl" : "text-base"}`}>
          {String(id).padStart(3, "0")}
        </span>
        <span className={`leading-snug ${small}`}>
          {owned.map((c, i) => (
            <span key={i} className={highlight && c.hex.toLowerCase() !== highlight.toLowerCase() ? CHIP_QUIET : undefined}>
              {i > 0 && ", "}
              {c.name ?? c.hex.toUpperCase()}
            </span>
          ))}
        </span>
        {children ?? (missing.length > 0 && (
          <span className={`mt-auto flex flex-col gap-1 pt-2.5 font-medium leading-snug ${small}`}>
            {missing.map((c) => (
              <span key={c.hex} className="flex items-start gap-1.5">
                <span
                  aria-hidden
                  className={`mt-[0.1em] flex-shrink-0 border border-black/10 ${large ? "h-4 w-4" : "h-3 w-3"}`}
                  style={{ backgroundColor: c.hex }}
                />
                {t("missing", { colour: c.name ?? c.hex.toUpperCase() })}
              </span>
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}
