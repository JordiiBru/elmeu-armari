"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { Category, GarmentWithColors } from "@/lib/prendas/types";
import type { SanzoPalette } from "@/lib/outfits/types";
import { anchorFor } from "@/lib/outfits/engine";
import { suggestColours } from "@/lib/colors/from-photo";
import {
  assessColour,
  candidateColours,
  rankRecommendations,
  wardrobeReach,
  CANDIDATE_ID,
  SHOPPING_CATEGORIES,
  type Assessment,
  type Example,
  type ShoppingCategory,
  type WardrobeReach,
} from "@/lib/outfits/shopping";
import { ColourStrip } from "./ColourStrip";
import { PieceThumb } from "./PieceThumb";
import { pieceLabel } from "./OutfitTile";
import { Button, Heading, Icon, SegmentedControl, Stack, Text } from "@/components/ui";

/** Colours listed at first, and added per "veure'n més". */
const PAGE = 6;
/** Colours assessed per tick: small enough that a phone keeps scrolling
 * while the list is worked out (a category is about a second of engine). */
const BATCH = 6;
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

/** A suggested colour: one row, opened in place to show its looks. */
function Row({ a, open, onToggle }: { a: Assessment; open: boolean; onToggle: () => void }) {
  const t = useTranslations("compra");
  return (
    <li className="border-b border-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-16 w-full items-center gap-4 py-3 text-left outline-none focus-visible:ring-1 focus-visible:ring-focus-ring"
      >
        <span
          aria-hidden
          className="block h-11 w-11 flex-shrink-0 border border-border"
          style={{ backgroundColor: a.hex }}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-serif text-lg leading-snug break-words">{a.name ?? a.hex.toUpperCase()}</span>
          <Text variant="caption" tone="secondary" as="span">
            {t(`family.${a.family}`)}
          </Text>
        </span>
        <Icon
          name="chevron-down"
          size={16}
          className={`flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="pb-6 pt-2">
          <Looks a={a} />
        </div>
      )}
    </li>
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

export function ShoppingAdvisor({ garments }: { garments: GarmentWithColors[] }) {
  const t = useTranslations("compra");
  const [category, setCategory] = useState<ShoppingCategory>("PANTS");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const [hex, setHex] = useState<string | null>(null);
  const [reach, setReach] = useState<WardrobeReach | null>(null);
  const [recs, setRecs] = useState<Partial<Record<ShoppingCategory, Assessment[]>>>({});

  // The wardrobe's reach runs the engine once per piece: kept off the
  // first paint, so the controls show before the numbers. A new wardrobe
  // drops the lists worked out for the old one.
  useEffect(() => {
    const id = setTimeout(() => {
      setReach(wardrobeReach(garments));
      setRecs({});
    }, 0);
    return () => clearTimeout(id);
  }, [garments]);

  // Worked out a few colours per tick and kept per category, so going
  // back to one is instant.
  const cached = recs[category] !== undefined;
  useEffect(() => {
    if (!reach || cached) return;
    let cancelled = false;
    const hexes = candidateColours(category);
    const done: Assessment[] = [];
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      if (cancelled) return;
      for (const h of hexes.slice(i, i + BATCH)) done.push(assessColour(category, h, reach));
      i += BATCH;
      if (i < hexes.length) timer = setTimeout(step, 0);
      else setRecs((prev) => ({ ...prev, [category]: rankRecommendations(done) }));
    };
    timer = setTimeout(step, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [category, reach, cached]);

  const assessment = useMemo(
    () => (reach && hex ? assessColour(category, hex, reach) : null),
    [reach, hex, category],
  );

  // The colours already owned in this category, as one strip: what the
  // suggestions are measured against.
  const owned = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of garments) {
      if (g.category !== category) continue;
      for (const c of g.colors) counts.set(c.hex, (counts.get(c.hex) ?? 0) + 1);
    }
    return [...counts].map(([h, count]) => ({ hex: h, count }));
  }, [garments, category]);

  const list = recs[category];
  const missing = reach ? missingFor(category, reach) : null;

  return (
    <Stack gap={9}>
      <Stack gap={4}>
        <SegmentedControl
          ariaLabel={t("what")}
          grid
          columns={2}
          value={category}
          onChange={(c) => {
            setCategory(c);
            setShown(PAGE);
            setOpen(null);
          }}
          options={SHOPPING_CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) }))}
        />
        {owned.length > 0 && (
          <Stack gap={2}>
            <Text variant="caption" tone="secondary" as="p">
              {t("yours")}
            </Text>
            <ColourStrip colours={owned} className="h-6" />
          </Stack>
        )}
      </Stack>

      <Section title={t("suggest.title")}>
        {missing ? (
          <Quiet>{t(missing)}</Quiet>
        ) : !list ? (
          <Quiet>{t("thinking")}</Quiet>
        ) : list.length === 0 ? (
          <Quiet>{t("suggest.empty")}</Quiet>
        ) : (
          <Stack gap={5}>
            <ol className="border-t border-border">
              {list.slice(0, shown).map((a) => (
                <Row
                  key={a.hex}
                  a={a}
                  open={open === a.hex}
                  onToggle={() => setOpen(open === a.hex ? null : a.hex)}
                />
              ))}
            </ol>
            {shown < list.length && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShown((x) => x + PAGE)}
                className="w-full sm:w-auto sm:min-w-48 sm:self-center"
              >
                {t("suggest.more")}
              </Button>
            )}
          </Stack>
        )}
      </Section>

      <Section title={t("check.title")}>
        <ColourInput hex={hex} onChange={setHex} />
        {hex && !missing && (assessment ? <Verdict a={assessment} /> : <Quiet>{t("thinking")}</Quiet>)}
      </Section>
    </Stack>
  );
}
