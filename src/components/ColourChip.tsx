import type { ReactNode } from "react";

/** The paper every chip is printed on: white in both themes, on purpose,
 * because a colour is only judged against white. */
export const CHIP_PAPER = "flex w-full flex-col bg-white text-[#1a1917] shadow-[var(--shadow-2)]";
/** Second-line ink on that paper. */
export const CHIP_QUIET = "text-[#6f6a63]";

/** One colour as a printed chip: the colour, and its name and code under
 * it. `PaletteChip` is the same paper for a whole palette. */
export function ColourChip({
  hex,
  name,
  note,
  shape = "aspect-square",
  children,
}: {
  hex: string;
  name: string;
  note?: string;
  /** Proportion of the colour block. */
  shape?: string;
  /** At the foot of the chip. */
  children?: ReactNode;
}) {
  return (
    <span className={`${CHIP_PAPER} h-full text-left`}>
      <span aria-hidden className={`block w-full border-b border-black/10 ${shape}`} style={{ backgroundColor: hex }} />
      <span className="flex flex-col gap-0.5 px-2 pt-2 pb-2.5">
        <span className="text-[0.8125rem] font-medium leading-tight break-words">{name}</span>
        {note && <span className={`text-[0.6875rem] leading-snug tabular-nums ${CHIP_QUIET}`}>{note}</span>}
      </span>
      {children}
    </span>
  );
}
