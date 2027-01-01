import type { SanzoPalette } from "@/lib/outfits/types";
import { paletteColors } from "@/lib/colors";

/**
 * A palette as a printed colour chip: the colours on top, a white margin
 * with its number and names under them. White in both themes, on purpose:
 * it is paper, and a colour is only judged against white. A colour nothing
 * in the wardrobe wears yet stands low, as it does in the builder.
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
  const colors = paletteColors(palette);
  return (
    <span className="flex h-full w-full flex-col bg-white text-[#1a1917] shadow-[var(--shadow-2)]">
      <span aria-hidden className={`flex w-full items-end ${large ? "h-[30svh] min-h-44" : "aspect-square"}`}>
        {colors.map((c, i) => (
          <span
            key={i}
            className={`flex-1 ${worn.includes(i) ? "h-full" : "h-1/6"}`}
            style={{ backgroundColor: c.hex }}
          />
        ))}
      </span>
      <span className={`flex flex-col ${large ? "gap-1 px-4 pt-3 pb-4" : "gap-0.5 px-2.5 pt-2 pb-3"}`}>
        <span className={`font-medium tabular-nums leading-tight ${large ? "text-2xl" : "text-base"}`}>
          {String(palette.id).padStart(3, "0")}
        </span>
        <span className={`leading-snug ${large ? "text-sm" : "line-clamp-2 min-h-[2lh] text-[0.6875rem]"}`}>
          {colors.map((c) => c.name ?? c.hex).join(", ")}
        </span>
      </span>
    </span>
  );
}
