import { useId } from "react";
import type { Category } from "@/lib/prendas/types";

/** Outline first (it takes the colour), then the lines drawn over it. */
interface Shape {
  body: string;
  lines: string;
}

const BAG: Shape = {
  body: "M12 25H52L56 55H8Z",
  lines: "M22 31V19C22 6 42 6 42 19V31",
};

const BY_CATEGORY: Record<Category, Shape> = {
  OUTERWEAR: {
    body: "M24 7 14 12C11 14 10 17 9 22L5 46 13 48 17 31V58H47V31L51 48 59 46 55 22C54 17 53 14 50 12L40 7 32 20Z",
    lines: "M24 7 21 17 32 30 43 17 40 7M32 30V58M21 44H27M37 44H43",
  },
  SWEATER: {
    body: "M24 10 14 14C11 16 10 19 9 24L4 50 12 52 18 31V55H46V31L52 52 60 50 55 24C54 19 53 16 50 14L40 10C38 15 26 15 24 10Z",
    lines: "M18 50H46M5 45.5 13.5 47.5M59 45.5 50.5 47.5M21.5 11C24 19 40 19 42.5 11",
  },
  SHIRT: {
    body: "M23 10 11 16 5 29 14 33 18 27V55H46V27L50 33 59 29 53 16 41 10C39 17 25 17 23 10Z",
    lines: "M7 25.5 15.8 29.8M57 25.5 48.2 29.8",
  },
  PANTS: {
    body: "M19 7H45L50 57H37L32 25 27 57H14Z",
    lines: "M18.5 12.5H45.5M32 12.5V25M18 20C22 20 24 17 24 12.5M46 20C42 20 40 17 40 12.5",
  },
  SHOES: {
    body: "M6 22C10 26 16 25 20 19L34 31C40 36 50 35 56 40 59 43 59 47 58 50H6Z",
    lines: "M6 44H58.5M25 23.5 21 29M29.5 27.5 25.5 33M34 31 30 37",
  },
  ACCESSORI: BAG,
};

const SHORTS: Shape = {
  body: "M17 14H47L53 46H35L32 32 29 46H11Z",
  lines: "M16 20H48M32 20V32",
};

/** A shirt stands for every shirt, but a bag does not stand for a ring:
 * accessories have a drawing each. */
const ACCESSORIES: Record<string, Shape> = {
  ANELL: {
    body: "M32 20A18 18 0 1 0 32 56 18 18 0 1 0 32 20ZM32 25A13 13 0 1 0 32 51 13 13 0 1 0 32 25Z",
    lines: "M27 8H37L41 12.5 32 20 23 12.5ZM23 12.5H41",
  },
  RELLOTGE: {
    body: "M25 6H39L41 20A15 15 0 0 1 41 44L39 58H25L23 44A15 15 0 0 1 23 20Z",
    lines: "M32 21A11 11 0 1 0 32 43 11 11 0 1 0 32 21M32 26V32L36 35",
  },
  CINTURO: {
    body: "M4 27H56L60 32 56 37H4Z",
    lines: "M12 22H28V42H12ZM28 32H19M38 32H38.1M44 32H44.1M50 32H50.1",
  },
  BOSSA: BAG,
  BARRET: {
    body: "M20 40 23 20C24 14 29 17 32 17 35 17 40 14 41 20L44 40C54 40 59 42 59 44 59 48 46 50 32 50 18 50 5 48 5 44 5 42 10 40 20 40Z",
    lines: "M21 34H43M20 40C26 43 38 43 44 40",
  },
  BUFANDA: {
    body: "M18 11C26 6 38 6 46 11 51 16 49 24 42 28V55H31V31C23 31 16 27 15 21 15 17 16 13 18 11Z",
    lines: "M19 14C26 21 38 21 45 14M31 31 42 28M31 49H42M33 55V59M36.5 55V59M40 55V59",
  },
  ULLERES: {
    body: "M6 25H28V33C28 40 23 43 17 43 11 43 6 40 6 33ZM36 25H58V33C58 40 53 43 47 43 41 43 36 40 36 33Z",
    lines: "M28 28C30 26 34 26 36 28M6 27 3 23M58 27 61 23",
  },
  NECKLACE: {
    body: "M32 42 38 50 32 58 26 50Z",
    lines: "M12 7C12 26 22 38 32 42 42 38 52 26 52 7",
  },
  BRACELET: {
    body: "M32 17C47 17 58 23 58 33 58 43 47 49 32 49 17 49 6 43 6 33 6 23 17 17 32 17ZM32 23C20 23 12 27 12 31 12 36 20 40 32 40 44 40 52 36 52 31 52 27 44 23 32 23Z",
    lines: "",
  },
  EARRINGS: {
    body: "M19 26 26 42A8 8 0 1 1 12 42ZM45 26 52 42A8 8 0 1 1 38 42Z",
    lines: "M19 26V18C15 17 15 10 19 10 22 10 23 12 23 14M45 26V18C41 17 41 10 45 10 48 10 49 12 49 14",
  },
  CAP: {
    body: "M10 38C10 22 20 14 31 14 43 14 50 23 50 36 56 37 61 40 62 45 54 43 47 42 40 42 30 42 20 43 10 45Z",
    lines: "M31 14V11M31 14C24 20 22 30 22 42.5M10 38C22 35 38 34 50 36",
  },
  TIE: {
    body: "M26 6H38L41 13 36 19 42 48 32 59 22 48 28 19 23 13Z",
    lines: "M28 19H36M26 31 38 27M24 40 39.5 35",
  },
  GLOVES: {
    body: "M20 58V36L12 28C9 25 13 21 16 23L22 28V13C22 9 27 9 27 13V10C27 6 32 6 32 10V11C32 7 37 7 37 11V15C37 11 42 11 42 15V42C42 46 40 48 40 50V58Z",
    lines: "M27 13V27M32 11V27M37 15V27M20 51H40",
  },
  BACKPACK: {
    body: "M16 58V26C16 14 22 11 32 11 42 11 48 14 48 26V58Z",
    lines: "M26 11V9C26 5 38 5 38 9V11M22 38H42V52H22ZM22 43H42M24 26H40M16 36H12V54H16M48 36H52V54H48",
  },
  BEANIE: {
    body: "M12 44C12 24 20 15 32 15 44 15 52 24 52 44V55H12Z",
    lines: "M12 44H52M20 44V55M28 44V55M36 44V55M44 44V55M32 15A4 4 0 1 1 32.1 15",
  },
  FOULARD: {
    body: "M6 20H58L32 54Z",
    lines: "M6 20C16 28 48 28 58 20M6 20 3 11M58 20 61 11",
  },
  // A swing tag: a piece, without saying which.
  OTHER: {
    body: "M10 10H32L56 34 34 56 10 32Z",
    lines: "M20 17A3 3 0 1 0 20.1 17",
  },
};

function shapeOf({ category, subtype, length }: Piece): Shape {
  if (category === "ACCESSORI" && subtype) return ACCESSORIES[subtype] ?? ACCESSORIES.OTHER;
  if (category === "PANTS" && length === "SHORT") return SHORTS;
  return BY_CATEGORY[category];
}

interface Piece {
  category: Category;
  subtype?: string | null;
  length?: string | null;
}

interface Props {
  piece: Piece;
  /** What it is painted with: one colour whole, several in equal bands. */
  colours?: string[];
  className?: string;
}

/** The kind of piece as a hairline drawing, in the stroke of `Icon`. */
export function GarmentDrawing({ piece, colours = [], className }: Props) {
  const { body, lines } = shapeOf(piece);
  const bandsId = useId();
  const banded = colours.length > 1;
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable={false}
      className={className}
    >
      {banded && (
        <linearGradient id={bandsId}>
          {colours.flatMap((hex, i) => [
            <stop key={`${i}-from`} offset={i / colours.length} stopColor={hex} />,
            <stop key={`${i}-to`} offset={(i + 1) / colours.length} stopColor={hex} />,
          ])}
        </linearGradient>
      )}
      <path
        d={body}
        fillRule="evenodd"
        vectorEffect="non-scaling-stroke"
        className="transition-[fill] duration-[var(--duration-slow)]"
        style={{ fill: banded ? `url(#${bandsId})` : (colours[0] ?? "transparent") }}
      />
      <path d={lines} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
