import { useTranslations } from "next-intl";
import { CHIP_PAPER, CHIP_QUIET } from "./ColourChip";

/** A colour the wardrobe lacks: its own frame around bare paper, a place
 * kept for it. Same width as the others, so a palette of three reads as
 * three. The hairline inside keeps a pale frame visible on the paper. */
const hollow = (hex: string, width: number) => ({
  boxShadow: `inset 0 0 0 ${width}px ${hex}, inset 0 0 0 ${width + 1}px rgb(0 0 0 / 0.15)`,
});

/**
 * A palette as a printed colour chip: the colours on top, a white margin
 * with its number and names under them. Without `worn` every colour is
 * solid: the palette as the dictionary prints it.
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
  const has = (i: number) => !worn || worn.includes(i);
  const missing = colors.filter((_, i) => !has(i));
  const small = large ? "text-sm" : "text-[0.6875rem]";
  return (
    <span className={`${CHIP_PAPER} h-full`}>
      <span aria-hidden className={`flex w-full border-b border-black/10 ${large ? "h-[30svh] min-h-44" : "aspect-square"}`}>
        {colors.map((c, i) => (
          <span
            key={i}
            className="flex-1"
            style={has(i) ? { backgroundColor: c.hex } : hollow(c.hex, large ? 12 : 7)}
          />
        ))}
      </span>
      <span className={`flex flex-1 flex-col ${large ? "gap-1 px-4 pt-3 pb-4" : "gap-0.5 px-2.5 pt-2 pb-3"}`}>
        <span className={`font-medium tabular-nums leading-tight ${large ? "text-2xl" : "text-base"}`}>
          {String(id).padStart(3, "0")}
        </span>
        <span className={`leading-snug ${small}`}>
          {colors.map((c, i) => (
            <span key={i} className={highlight && c.hex.toLowerCase() !== highlight.toLowerCase() ? CHIP_QUIET : undefined}>
              {i > 0 && ", "}
              {c.name ?? c.hex.toUpperCase()}
            </span>
          ))}
        </span>
        {missing.length > 0 && (
          <span className={`mt-auto flex flex-col gap-1 pt-2 font-medium leading-snug ${small}`}>
            {missing.map((c) => (
              <span key={c.hex} className="flex items-start gap-1.5">
                <span
                  aria-hidden
                  className={`mt-[0.1em] flex-shrink-0 ${large ? "h-4 w-4" : "h-3 w-3"}`}
                  style={hollow(c.hex, 3)}
                />
                {t("missing", { colour: c.name ?? c.hex.toUpperCase() })}
              </span>
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
