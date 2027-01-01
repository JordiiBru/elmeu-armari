import { useTranslations } from "next-intl";
import { CHIP_PAPER, CHIP_QUIET } from "./ColourChip";

/**
 * A palette as a printed colour chip: its colours, always whole, and its
 * number on a white margin.
 *
 * With `worn`, a small square under each colour says whether the wardrobe
 * has it: filled with the colour, or empty. Nothing is written about it,
 * only said to a screen reader. Names are left to the large chip and to
 * `highlight`, where they are what you came to read.
 */
export function PaletteChip({
  id,
  colors,
  worn,
  highlight,
  large = false,
}: {
  id: number;
  colors: { hex: string; name: string | null }[];
  /** The colours the wardrobe wears, by position. */
  worn?: number[];
  /** The colour this palette was reached from, in full ink. */
  highlight?: string;
  large?: boolean;
}) {
  const t = useTranslations("ownedPalettes");
  const nameOf = (c: { hex: string; name: string | null }) => c.name ?? c.hex.toUpperCase();
  const missing = worn ? colors.filter((_, i) => !worn.includes(i)) : [];
  const named = large || highlight !== undefined;
  return (
    <span className={`${CHIP_PAPER} h-full`}>
      <span aria-hidden className={`flex w-full border-b border-black/10 ${large ? "h-[30svh] min-h-44" : "aspect-square"}`}>
        {colors.map((c, i) => (
          <span key={i} className="flex-1" style={{ backgroundColor: c.hex }} />
        ))}
      </span>
      {worn && (
        <span aria-hidden className={`flex w-full ${large ? "pt-4" : "pt-2.5"}`}>
          {colors.map((c, i) => (
            <span key={i} className="flex flex-1 justify-center">
              <span
                className={`border ${large ? "h-4 w-4" : "h-2.5 w-2.5"} ${worn.includes(i) ? "border-black/15" : "border-black/45"}`}
                style={worn.includes(i) ? { backgroundColor: c.hex } : undefined}
              />
            </span>
          ))}
        </span>
      )}
      <span className={`flex flex-col ${large ? "gap-1 px-4 pt-3 pb-4" : "gap-0.5 px-2.5 pt-2 pb-3"}`}>
        <span className={`font-medium tabular-nums leading-tight ${large ? "text-2xl" : "text-base"}`}>
          {String(id).padStart(3, "0")}
        </span>
        <span className={named ? `leading-snug ${large ? "text-sm" : "text-[0.6875rem]"}` : "sr-only"}>
          {colors.map((c, i) => (
            <span key={i} className={highlight && c.hex.toLowerCase() !== highlight.toLowerCase() ? CHIP_QUIET : undefined}>
              {i > 0 && ", "}
              {nameOf(c)}
            </span>
          ))}
        </span>
        {missing.length > 0 && (
          <span className="sr-only">{t("missing", { colour: missing.map(nameOf).join(", ") })}</span>
        )}
      </span>
    </span>
  );
}
