"use client";

import { useCallback, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { GarmentWithColors } from "@/lib/prendas/types";
import { palettes } from "@/lib/colors";
import { planTrip, weatherFor, MAX_TRIP_DAYS } from "@/lib/outfits/pack";
import type { PackMode, TripDay, TripError, TripPlan } from "@/lib/outfits/pack";
import { addDays, daysBetween, dayToISO, isoToDay } from "@/lib/outfits/week";
import { PieceThumb } from "./PieceThumb";
import { pieceLabel } from "./OutfitTile";
import {
  Button,
  Checkbox,
  Field,
  Heading,
  Icon,
  Input,
  SegmentedControl,
  Stack,
  Text,
  TextButton,
} from "@/components/ui";

/** What the planner takes as clothes: the pieces the plan wears, plus coats. */
const CLOTHES = ["SHIRT", "SWEATER", "PANTS", "OUTERWEAR"];

/** A first trip is a long weekend. */
const DEFAULT_TRIP_DAYS = 3;

function dayLabel(iso: string, locale: string): string {
  // A day key, read back in UTC: which day it names was settled already.
  return isoToDay(iso).toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** A form or result section: a serif title over a strong rule, so it
 * never reads like the small-caps labels of the options inside it. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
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

/** Wrapping grid sized to the screen, never a horizontal scroller. */
const TILE_GRID = "grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-3";

/** The suitcase grouped the way it is packed: outer layers first. */
const PACK_ORDER = ["OUTERWEAR", "SHIRT", "SWEATER", "PANTS", "SHOES", "ACCESSORI"] as const;
type PackCategory = (typeof PACK_ORDER)[number];

function ToggleTile({
  garment,
  selected,
  onToggle,
  label,
}: {
  garment: GarmentWithColors;
  selected: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      aria-label={label}
      className="relative text-left outline-none focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden border transition-[border-color,opacity] duration-[var(--duration-base)] ease-[var(--ease-standard)] ${
          selected ? "border-text-primary border-2" : "border-border opacity-40"
        }`}
      >
        <PieceThumb garment={garment} thumb loading="lazy" sizes="120px" className="h-full w-full" />
        {selected && (
          <span className="absolute top-1.5 right-1.5 inline-flex bg-text-primary p-1 text-text-inverse">
            <Icon name="check" size={12} />
          </span>
        )}
      </div>
    </button>
  );
}

/** Pieces shown on a closed row: enough to recognise the group. */
const ROW_PREVIEW = 4;

/**
 * One kind of piece as a row, closed by default: the whole wardrobe comes
 * along until you say otherwise, so choosing is something you open, not
 * something you scroll past. It says how much of it is coming.
 */
function PieceRow({
  category,
  garments,
  selected,
  open,
  onToggle,
  onChange,
}: {
  category: PackCategory;
  garments: GarmentWithColors[];
  selected: ReadonlySet<string>;
  open: boolean;
  onToggle: () => void;
  onChange: (next: Set<string>) => void;
}) {
  const t = useTranslations("maleta.pool");
  const tLabels = useTranslations("labels");
  const coming = garments.filter((g) => selected.has(g.id));
  const all = coming.length === garments.length;

  const set = (ids: string[], on: boolean) => {
    const next = new Set(selected);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onChange(next);
  };
  const ids = garments.map((g) => g.id);

  return (
    <li className="border-b border-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-16 w-full items-center gap-4 py-2.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-focus-ring"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-serif text-lg leading-snug">{t(`kinds.${category}`)}</span>
          <Text variant="caption" tone={all ? "secondary" : "primary"} tabular as="span">
            {all
              ? t("all")
              : coming.length === 0
                ? t("none")
                : t("count", { selected: coming.length, total: garments.length })}
          </Text>
        </span>
        {!open && (
          <span aria-hidden className="flex flex-shrink-0 gap-1">
            {coming.slice(0, ROW_PREVIEW).map((g) => (
              <PieceThumb key={g.id} garment={g} thumb loading="lazy" sizes="36px" className="h-11 w-8 border border-border" />
            ))}
          </span>
        )}
        <Icon name="chevron-down" size={16} className={`flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="flex flex-col gap-2 pb-6">
          <TextButton type="button" tone="secondary" onClick={() => set(ids, !all)} className="self-start">
            {all ? t("removeAll") : t("addAll")}
          </TextButton>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
            {garments.map((g) => (
              <ToggleTile
                key={g.id}
                garment={g}
                selected={selected.has(g.id)}
                onToggle={() => set([g.id], !selected.has(g.id))}
                label={pieceLabel(tLabels, g)}
              />
            ))}
          </div>
        </div>
      )}
    </li>
  );
}

function PieceTile({ garment, note }: { garment: GarmentWithColors; note?: string }) {
  const tLabels = useTranslations("labels");
  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      <PieceThumb garment={garment} thumb loading="lazy" sizes="120px" className="aspect-[3/4] w-full border border-border" />
      <Text variant="caption" tone="secondary" truncate className="block">
        {note ?? pieceLabel(tLabels, garment)}
      </Text>
    </li>
  );
}

function DayCell({
  day,
  n,
  washed,
}: {
  day: TripDay;
  n: number;
  /** What goes in the wash once this day is over. */
  washed: GarmentWithColors[];
}) {
  const t = useTranslations("maleta.result");
  const locale = useLocale();
  const pieces = day.outfit ? [...day.outfit, ...(day.coat ? [day.coat] : []), ...day.accessories] : [];
  return (
    // A vertical axis on the left, one dot per day. From sm up the day's
    // date and palette sit in a column of their own, beside the pieces.
    <li className="group relative grid grid-cols-[1rem_1fr] gap-x-4 pb-12 sm:gap-x-6">
      <span aria-hidden className="absolute top-2 bottom-0 left-2 w-px bg-border-strong group-last:hidden" />
      {/* Timeline dot: a documented exception to square corners. */}
      <span
        aria-hidden
        className={`relative mt-1 h-4 w-4 rounded-full border-2 border-text-primary ${
          day.outfit ? "bg-text-primary" : "bg-background"
        }`}
      />
      <div className="grid min-w-0 gap-4 sm:grid-cols-[12rem_1fr] sm:gap-8">
        <Stack gap={3}>
          <div>
            <Text variant="caption" tone="secondary" as="p">
              {t("day", { n })}
            </Text>
            <Text as="h3" className="font-serif text-lg first-letter:uppercase">
              {dayLabel(day.date, locale)}
            </Text>
          </div>
          {day.palette && (
            <Stack gap={1}>
              <div aria-hidden className="flex h-2 w-full max-w-48 overflow-hidden">
                {day.palette.colores.map((hex, i) => (
                  <span key={i} className="flex-1" style={{ backgroundColor: hex }} />
                ))}
              </div>
              <Text variant="small" italic tone="secondary">
                {t("palette", { name: day.palette.nombre })}
              </Text>
            </Stack>
          )}
        </Stack>
        <Stack gap={5}>
        {day.outfit ? (
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-7">
            {pieces.map((g) => (
              <PieceTile key={g.id} garment={g} />
            ))}
          </ul>
        ) : (
          <Text variant="small" italic className="text-danger">
            {t(`missing.${day.missing ?? "colour"}`)}
          </Text>
        )}
        {washed.length > 0 && (
          <Stack gap={2}>
            <Text variant="small" italic tone="secondary" as="p">
              {t("laundryHere")}
            </Text>
            <ul className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-12">
              {washed.map((g) => (
                <li key={g.id} className="min-w-0">
                  <PieceThumb garment={g} thumb loading="lazy" sizes="60px" className="aspect-[3/4] w-full border border-border" />
                </li>
              ))}
            </ul>
          </Stack>
        )}
        </Stack>
      </div>
    </li>
  );
}

function PlanView({
  plan,
  onTryLaundry,
}: {
  plan: TripPlan;
  /** Plan again with laundry on; absent when it already is. */
  onTryLaundry?: () => void;
}) {
  const t = useTranslations("maleta");
  const tLabels = useTranslations("labels");
  const washedAfter = new Map(plan.laundry.map((s) => [s.after, s.garments]));
  // The missing piece is usually in the wash, not missing from the wardrobe.
  const laundryHelps = plan.days.some((d) => d.missing === "top" || d.missing === "pants");
  // Scroll the plan into view when it appears: the form above it is long.
  const reveal = useCallback((el: HTMLElement | null) => {
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <div ref={reveal} className="flex scroll-mt-[100px] flex-col gap-16">
      <Section title={t("result.days")}>
        {laundryHelps && onTryLaundry && (
          <TextButton type="button" onClick={onTryLaundry} className="self-start">
            {t("tryLaundry")}
          </TextButton>
        )}
        <ol>
          {plan.days.map((day, i) => (
            <DayCell key={day.date} day={day} n={i + 1} washed={washedAfter.get(day.date) ?? []} />
          ))}
        </ol>
      </Section>

      <Section title={t("result.packed")}>
        <Text variant="small" tone="secondary">
          {t("result.packedCount", { count: plan.packed.length })}
        </Text>
        <Stack gap={6}>
          {PACK_ORDER.map((category) => {
            const items = plan.packed.filter((g) => g.category === category);
            if (items.length === 0) return null;
            return (
              <Stack key={category} gap={3}>
                <Text variant="caption" tone="secondary" as="h3">
                  {tLabels(`category.${category}`)} · {items.length}
                </Text>
                <ul className={TILE_GRID}>
                  {items.map((g) => (
                    <PieceTile key={g.id} garment={g} />
                  ))}
                </ul>
              </Stack>
            );
          })}
        </Stack>
      </Section>
    </div>
  );
}

/**
 * The trip form and its plan. The plan is computed here, in the browser,
 * the same way "què hi combina" runs the engine: everything it needs is
 * already on the page and nothing is saved.
 */
export function PackPlanner({
  garments,
  todayISO,
}: {
  garments: GarmentWithColors[];
  todayISO: string;
}) {
  const t = useTranslations("maleta");
  const kinds = PACK_ORDER.map((category) => ({
    category,
    garments: garments.filter((g) => g.category === category),
  })).filter((k) => k.garments.length > 0);

  const [start, setStart] = useState(todayISO);
  const [end, setEnd] = useState(() => dayToISO(addDays(isoToDay(todayISO), DEFAULT_TRIP_DAYS - 1)));
  const [mode, setMode] = useState<PackMode>("minimize");
  const [laundry, setLaundry] = useState(false);
  // Everything is offered by default: the person takes out what stays home.
  const [packing, setPacking] = useState<ReadonlySet<string>>(() => new Set(garments.map((g) => g.id)));
  const [openKind, setOpenKind] = useState<PackCategory | null>(null);
  // The plan keeps what it was asked with, so what it says does not change
  // when the form is touched afterwards. A new id remounts the view, which
  // scrolls it into sight again.
  const [result, setResult] = useState<
    | { id: number; plan: TripPlan; laundry: boolean }
    | TripError
    | null
  >(null);
  const plan = result !== null && typeof result !== "string" ? result : null;
  // Every look proposed so far, so the next press tries others.
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  // The settings the looks in `seen` were proposed under. Change any of them
  // and the list starts again: looks from another trip are not repeats.
  const [seenFor, setSeenFor] = useState("");
  const [pending, startTransition] = useTransition();

  const span = start && end ? daysBetween(isoToDay(start), isoToDay(end)) + 1 : 0;

  const packedOf = (categories: readonly string[]) =>
    garments.filter((g) => categories.includes(g.category) && packing.has(g.id));

  const submit = (overrides?: { laundry?: boolean }) => {
    if (!start || !end) {
      setResult("range");
      return;
    }
    const useLaundry = overrides?.laundry ?? laundry;
    // A trip that starts today is not washed yet: a dirty piece stays home.
    const chosen = packedOf(CLOTHES);
    const leaving = start === todayISO ? chosen.filter((g) => !g.dirtySince) : chosen;
    const weather = weatherFor(chosen);
    const key = [start, end, weather, mode, useLaundry, [...packing].sort()].join("|");
    const base = key === seenFor ? seen : new Set<string>();
    startTransition(() => {
      const next = planTrip({
        start: isoToDay(start),
        end: isoToDay(end),
        weather,
        mode,
        laundry: useLaundry,
        pool: leaving,
        shoes: packedOf(["SHOES"]),
        accessories: packedOf(["ACCESSORI"]),
        palettes,
        // Pressing again proposes looks not shown yet, while there are any.
        seen: base,
        // And coming back another day is not the same suitcase again.
        seed: Math.random(),
      });
      if (typeof next === "string") {
        setResult(next);
        return;
      }
      setSeen(new Set([...base, ...next.days.flatMap((d) => (d.look ? [d.look] : []))]));
      setSeenFor(key);
      setResult({ id: (plan?.id ?? 0) + 1, plan: next, laundry: useLaundry });
    });
  };

  return (
    <Stack gap={9} className="md:gap-16">
      {/* Dates and the button first: that is a whole answer already. What
          to leave at home sits under it on a phone, beside it from lg. */}
      <div className="grid gap-12 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-16">
        <Stack gap={6}>
          <Stack gap={3}>
            <div className="grid grid-cols-2 gap-6">
              <Field label={t("start")} htmlFor="trip-start">
                <Input id="trip-start" type="date" value={start} min={todayISO} onChange={(e) => setStart(e.target.value)} />
              </Field>
              <Field label={t("end")} htmlFor="trip-end">
                <Input id="trip-end" type="date" value={end} min={start || todayISO} onChange={(e) => setEnd(e.target.value)} />
              </Field>
            </div>
            {span >= 1 && (
              <Text variant="subtitle" italic tone="secondary" tabular>
                {t("length", { days: span, nights: span - 1 })}
              </Text>
            )}
          </Stack>
          <Stack gap={2}>
            <SegmentedControl<PackMode>
              value={mode}
              onChange={setMode}
              ariaLabel={t("mode.label")}
              options={[
                { value: "minimize", label: t("mode.minimize") },
                { value: "noRepeat", label: t("mode.noRepeat") },
              ]}
              className="self-start"
            />
            <Checkbox label={t("laundry.label")} checked={laundry} onChange={(e) => setLaundry(e.target.checked)} />
          </Stack>
          {/* One button for one action: here until there is a plan, then
              pinned to the corner, so another proposal is a tap away from
              anywhere in a long result. */}
          {!plan && (
            <Stack gap={3}>
              <Button type="button" size="lg" onClick={() => submit()} loading={pending} loadingText={t("submitting")} className="w-full">
                {t("submit")}
              </Button>
              {(result === "range" || result === "tooLong") && (
                <Text variant="small" italic className="font-serif text-danger" role="alert">
                  {t(`errors.${result}`, { max: MAX_TRIP_DAYS })}
                </Text>
              )}
            </Stack>
          )}
        </Stack>

        <section>
          <div className="flex items-baseline justify-between gap-4 border-b border-border-strong pb-3">
            <Heading level="title" as="h2">
              {t("pool.title")}
            </Heading>
            {/* Beside the pieces because they decide it: take the coats out
                and it turns warm. */}
            <Text variant="small" italic tone="secondary" as="p" aria-live="polite" className="flex-shrink-0">
              {t("weatherNow", { weather: t(`weather.${weatherFor(packedOf(CLOTHES))}`) })}
            </Text>
          </div>
          <ul>
            {kinds.map((k) => (
              <PieceRow
                key={k.category}
                category={k.category}
                garments={k.garments}
                selected={packing}
                open={openKind === k.category}
                onToggle={() => setOpenKind((c) => (c === k.category ? null : k.category))}
                onChange={setPacking}
              />
            ))}
          </ul>
        </section>
      </div>

      {plan && (
        // Room at the foot for the pinned button: it never covers a piece
        // at the end of the page.
        <div className="pb-20">
          <PlanView
            key={plan.id}
            plan={plan.plan}
            onTryLaundry={
              plan.laundry
                ? undefined
                : () => {
                    setLaundry(true);
                    submit({ laundry: true });
                  }
            }
          />
          {/* The wrapper is what is fixed: Button is `relative` itself. */}
          <div className="fixed right-6 bottom-6 z-20">
            <Button type="button" size="lg" onClick={() => submit()} loading={pending} loadingText={t("submitting")}>
              {t("reroll")}
            </Button>
          </div>
        </div>
      )}
    </Stack>
  );
}
