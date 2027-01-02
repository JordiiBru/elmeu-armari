"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { Category, GarmentWithColors } from "@/lib/prendas/types";
import type { SanzoPalette } from "@/lib/outfits/types";
import { anchorFor } from "@/lib/outfits/engine";
import { suggestColours } from "@/lib/colors/from-photo";
import {
  assessColour,
  wardrobeReach,
  CANDIDATE_ID,
  SHOPPING_CATEGORIES,
  type Assessment,
  type Example,
  type ShoppingCategory,
  type WardrobeReach,
} from "@/lib/outfits/shopping";
import type { Purchase } from "@/lib/outfits/purchases";
import { Recommended } from "./Recommended";
import { PieceThumb } from "./PieceThumb";
import { pieceLabel } from "./OutfitTile";
import { Heading, SegmentedControl, Stack, Text } from "@/components/ui";

/** Looks shown per colour: enough to see the idea, short on a phone. */
const LOOKS = 3;
/** Where the native picker opens: a mid grey, neither of the two colours
 * a garment most often is. */
const PICKER_START = "#808080";
/** How a look is worn, from the top down: a sweater goes over the shirt. */
const BODY_ORDER: Category[] = ["OUTERWEAR", "SWEATER", "SHIRT", "PANTS", "SHOES", "ACCESSORI"];
/** Pieces of a look: a wrapping grid sized to the screen, never a
 * horizontal scroller. Four across fits a 375 px phone; on a desktop the
 * looks sit three to a row, so each keeps three pieces across. */
const PIECE_GRID = "grid grid-cols-4 gap-2 md:grid-cols-3";

/** A form or result section: a serif title over a strong rule, so it
 * never reads like the small-caps labels of the options inside it. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack as="section" gap={5}>
      <div className="border-b border-border-strong pb-3">
        <Heading level="title" as="h2">
          {title}
        </Heading>
      </div>
      {children}
    </Stack>
  );
}

/** A palette as a band of flat colour, with a hairline under the colour
 * the new piece is worn as. */
function PaletteStrip({ palette, mark }: { palette: SanzoPalette; mark: number | null }) {
  return (
    <div aria-hidden className="flex w-full">
      {palette.colores.map((hex, i) => (
        <span key={i} className="flex flex-1 flex-col gap-1">
          <span className="block h-4" style={{ backgroundColor: hex }} />
          <span className={`block h-0.5 ${i === mark ? "bg-text-primary" : ""}`} />
        </span>
      ))}
    </div>
  );
}

function Thumb({ garment }: { garment: GarmentWithColors }) {
  const tLabels = useTranslations("labels");
  // The photo is decorative (alt=""), so the piece is named here.
  return (
    <span role="img" aria-label={pieceLabel(tLabels, garment)} className="block">
      <PieceThumb
        garment={garment}
        thumb
        loading="lazy"
        sizes="96px"
        className="aspect-[3/4] w-full border border-border"
      />
    </span>
  );
}

/** One look with the new piece: its palette, named, and the pieces head
 * to toe with the new one in its place. */
function Look({ example, hex }: { example: Example; hex: string }) {
  const t = useTranslations("compra");
  const pieces = [...example.group.garments].sort(
    (a, b) => BODY_ORDER.indexOf(a.category) - BODY_ORDER.indexOf(b.category),
  );
  return (
    <li className="flex min-w-0 flex-col gap-2">
      <PaletteStrip palette={example.palette} mark={example.candidateIndex} />
      <div className="flex items-baseline justify-between gap-3">
        <Text variant="small" tone="secondary" as="p" className="min-w-0 truncate">
          {example.palette.nombre}
        </Text>
        {example.fresh && (
          <Text variant="caption" as="span" className="flex-shrink-0">
            {t("newBadge")}
          </Text>
        )}
      </div>
      <ul className={PIECE_GRID}>
        {pieces.map((g) => (
          <li key={g.id} className="min-w-0">
            {g.id === CANDIDATE_ID ? (
              <span
                role="img"
                aria-label={t("candidate")}
                className="block aspect-[3/4] w-full border border-border-strong"
                style={{ backgroundColor: hex }}
              />
            ) : (
              <Thumb garment={g} />
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

function Looks({ a }: { a: Assessment }) {
  return (
    <ol className="grid gap-6 md:grid-cols-3 md:gap-8">
      {a.examples.slice(0, LOOKS).map((ex) => (
        <Look key={ex.palette.id} example={ex} hex={a.hex} />
      ))}
    </ol>
  );
}

/** A colour the user has in mind: the verdict, then the same looks. */
function Verdict({ a }: { a: Assessment }) {
  const t = useTranslations("compra");
  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level="title" as="h3">
          {t(`verdict.${a.verdict}`)}
        </Heading>
        {(!a.name || !a.wearable) && (
          <Text variant="small" italic tone="secondary" as="p">
            {a.name ? t("unusual") : t("outside")}
          </Text>
        )}
      </Stack>
      {a.duplicates.length > 0 && (
        <Stack gap={2}>
          <Text variant="caption" tone="secondary" as="p">
            {t("owned", { count: a.duplicates.length })}
          </Text>
          <ul className={PIECE_GRID}>
            {a.duplicates.map((g) => (
              <li key={g.id} className="min-w-0">
                <Thumb garment={g} />
              </li>
            ))}
          </ul>
        </Stack>
      )}
      {a.examples.length > 0 && <Looks a={a} />}
    </Stack>
  );
}

function ColourInput({ hex, onChange }: { hex: string | null; onChange: (hex: string) => void }) {
  const t = useTranslations("compra.check");
  const [offered, setOffered] = useState<string[] | null>(null);

  const fromPhoto = async (file: File | undefined) => {
    if (!file) return;
    const found = await suggestColours(file).catch((): string[] => []);
    setOffered(found);
    if (found[0]) onChange(found[0]);
  };

  return (
    <Stack gap={2}>
      <div className="flex items-center gap-4">
        {/* The swatch is the picker: one tap opens the native one. */}
        <label
          className="relative h-11 w-16 flex-shrink-0 cursor-pointer overflow-hidden border border-border transition-colors hover:border-text-primary"
          style={{ backgroundColor: hex ?? "transparent" }}
        >
          <span className="sr-only">{t("pick")}</span>
          <input
            type="color"
            value={hex ?? PICKER_START}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        {hex ? (
          <Text as="p" className="min-w-0 font-serif text-lg leading-snug break-words">
            {anchorFor(hex)?.canonical.name ?? hex.toUpperCase()}
          </Text>
        ) : (
          <Text variant="small" italic tone="secondary" as="p">
            {t("pick")}
          </Text>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-3">
        <label className="relative inline-flex min-h-11 cursor-pointer items-center font-serif text-sm italic text-text-secondary transition-colors hover:text-text-primary">
          <span>{t("fromPhoto")}</span>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => void fromPhoto(e.target.files?.[0])}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        {offered?.length === 0 && (
          <Text variant="small" italic tone="secondary">
            {t("photoNone")}
          </Text>
        )}
        {offered?.map((h) => (
          <button
            key={h}
            type="button"
            aria-label={t("usePhotoColour", { name: anchorFor(h)?.canonical.name ?? h.toUpperCase() })}
            aria-pressed={h === hex}
            onClick={() => onChange(h)}
            className="group inline-flex h-11 w-11 items-center justify-center outline-none focus-visible:ring-1 focus-visible:ring-focus-ring"
          >
            <span
              className={`block h-7 w-7 border transition-colors ${
                h === hex ? "border-2 border-text-primary" : "border-border group-hover:border-text-primary"
              }`}
              style={{ backgroundColor: h }}
            />
          </button>
        ))}
      </div>
    </Stack>
  );
}

function Quiet({ children }: { children: ReactNode }) {
  return (
    <Text variant="small" italic tone="secondary" as="p" aria-live="polite">
      {children}
    </Text>
  );
}

/** The piece a category needs beside it before any look can form: a look
 * is a top and trousers here (shoes optional). Null when nothing is
 * missing. */
function missingFor(category: ShoppingCategory, reach: WardrobeReach): "needTop" | "needPants" | null {
  const has = (c: Category) => reach.pieces.some((g) => g.category === c);
  if (category !== "PANTS" && !has("PANTS")) return "needPants";
  const needsTop = category === "PANTS" || category === "SHOES";
  if (needsTop && !has("SHIRT") && !has("SWEATER")) return "needTop";
  return null;
}

export function ShoppingAdvisor({
  garments,
  purchases,
}: {
  garments: GarmentWithColors[];
  purchases: Purchase[];
}) {
  const t = useTranslations("compra");
  const [category, setCategory] = useState<ShoppingCategory>("PANTS");
  const [hex, setHex] = useState<string | null>(null);
  const [reach, setReach] = useState<WardrobeReach | null>(null);

  // The wardrobe's reach runs the engine once per piece: kept off the
  // first paint, so the page shows before the answer can.
  useEffect(() => {
    const id = setTimeout(() => setReach(wardrobeReach(garments)), 0);
    return () => clearTimeout(id);
  }, [garments]);

  const assessment = useMemo(
    () => (reach && hex ? assessColour(category, hex, reach) : null),
    [reach, hex, category],
  );

  const missing = reach ? missingFor(category, reach) : null;

  return (
    <Stack gap={9}>
      <Section title={t("suggest.title")}>
        {purchases.length === 0 ? <Quiet>{t("suggest.empty")}</Quiet> : <Recommended purchases={purchases} />}
      </Section>

      <Section title={t("check.title")}>
        <SegmentedControl
          ariaLabel={t("what")}
          grid
          columns={2}
          value={category}
          onChange={setCategory}
          options={SHOPPING_CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) }))}
        />
        <ColourInput hex={hex} onChange={setHex} />
        {missing ? (
          <Quiet>{t(missing)}</Quiet>
        ) : (
          hex && (assessment ? <Verdict a={assessment} /> : <Quiet>{t("thinking")}</Quiet>)
        )}
      </Section>
    </Stack>
  );
}
