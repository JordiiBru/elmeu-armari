"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { unassignDayAction } from "@/app/outfits/actions";
import type { SanzoPalette, SavedOutfit, WeekDayPlan } from "@/lib/outfits/types";
import type { GarmentWithColors } from "@/lib/prendas/types";
import { DayPhoto } from "./DayPhoto";
import { OutfitCollage, OutfitTile, outfitSubtitle } from "./OutfitTile";
import { OutfitSheet } from "./OutfitSheet";
import { Card, Icon, Sheet, Text, EmptyState, TextLink } from "@/components/ui";

function parseDay(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

/** The seven stamps used to carry a hardcoded Catalan array. Intl knows
 * the abbreviations for every locale; it just spells them with a
 * trailing full stop that a 42px cell has no room for. */
function shortWeekday(date: Date, locale: string): string {
  return date
    .toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" })
    .replace(/\.$/, "");
}

function longDayLabel(iso: string, locale: string): string {
  return parseDay(iso).toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

export function WeekCalendar({
  days,
  savedOutfits,
  palettes,
  extraCandidates,
  todayISO,
  numbers,
}: {
  days: WeekDayPlan[];
  savedOutfits: SavedOutfit[];
  palettes: SanzoPalette[];
  extraCandidates: GarmentWithColors[];
  todayISO: string;
  /** Catalogue numbers (`catalogueNumbers`), the same on every surface. */
  numbers: Record<string, number>;
}) {
  const t = useTranslations("outfits");
  const paletteMap = useMemo(() => new Map(palettes.map((p) => [p.id, p])), [palettes]);
  const [openDate, setOpenDate] = useState<string | null>(null);
  // A day that already has an outfit opens on that outfit; an empty one
  // opens on the grid. The two are alternative sheets, never nested —
  // this app's panels can't contain another sheet.
  const [picking, setPicking] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const openDay = days.find((d) => d.date === openDate) ?? null;
  const pickedOutfit = savedOutfits.find((o) => o.id === pickedId) ?? null;

  const openCell = (day: WeekDayPlan) => {
    setOpenDate(day.date);
    setPickedId(day.outfit?.id ?? null);
    setPicking(day.outfit === null);
  };

  const close = () => {
    setOpenDate(null);
    setPicking(false);
    setPickedId(null);
  };

  const handleClear = (dayISO: string) => {
    startTransition(async () => {
      await unassignDayAction(dayISO);
      close();
    });
  };

  if (savedOutfits.length === 0) {
    return (
      <EmptyState
        title={t("emptyWeek")}
        hint={t("emptyWeekHint")}
        action={<TextLink href="#combinar">{t("emptyWeekAction")}</TextLink>}
      />
    );
  }

  return (
    <>
      {/* Seven across is right the moment there is width for it: a week
          is one line of time. On a phone there is not — seven columns of
          a 390px screen is a 45px stamp, and a 45px stamp cannot hold a
          standing figure, which is now what a day is a picture of.
          Wrapping was rejected once (#103) because the week was then the
          middle stratum and four rows of squares buried the day's answer
          and the collection between them. That plate is gone and the week
          is the top of the screen, so the objection went with it: four
          across, two rows, and cells that are nearly twice as wide. */}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7 sm:gap-3">
        {days.map((day) => (
          <DayCell
            key={day.date}
            day={day}
            isToday={day.date === todayISO}
            onOpen={() => openCell(day)}
          />
        ))}
      </div>

      {openDay && picking && (
        <DayPickerSheet
          dayISO={openDay.date}
          savedOutfits={savedOutfits}
          paletteMap={paletteMap}
          assignedOutfitId={openDay.outfit?.id ?? null}
          numbers={numbers}
          onPick={(id) => {
            setPickedId(id);
            setPicking(false);
          }}
          onBack={pickedId ? () => setPicking(false) : undefined}
          onClose={close}
        />
      )}

      {openDay && !picking && pickedOutfit && (
        <OutfitSheet
          outfit={pickedOutfit}
          palette={paletteMap.get(pickedOutfit.paletteId) ?? null}
          extraCandidates={extraCandidates}
          dayISO={openDay.date}
          todayISO={todayISO}
          isCommitted={openDay.outfit?.id === pickedOutfit.id}
          dayExtras={openDay.extras}
          dayEvent={openDay.outfit?.id === pickedOutfit.id ? openDay.event : null}
          onChangeOutfit={() => setPicking(true)}
          onClear={() => handleClear(openDay.date)}
          onClose={close}
        />
      )}
    </>
  );
}

function DayCell({
  day,
  isToday,
  onOpen,
}: {
  day: WeekDayPlan;
  isToday: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("outfits");
  const tLabel = useTranslations("labels");
  const locale = useLocale();
  const d = parseDay(day.date);
  const weekday = shortWeekday(d, locale);
  const title = day.outfit ? outfitSubtitle(tLabel, day.outfit) || day.outfit.name : null;

  return (
    <Card
      as="button"
      type="button"
      interactive="clickable"
      onClick={onOpen}
      data-testid="calendar-day-cell"
    >
      {/* Stacked and centred at seven-across, back to a baseline row
          once a cell is wide enough to hold both on one line. */}
      <div className="flex flex-col items-center gap-0 pb-1 sm:flex-row sm:items-baseline sm:justify-between sm:pb-2">
        {/* Which day is today is now the calendar's job alone, so it says
            it twice: full ink at the heavier caption weight, and the
            hairline around the photograph below. */}
        <Text variant={isToday ? "caption-strong" : "caption"} tone={isToday ? "primary" : "secondary"}>
          {weekday}
        </Text>
        <Text
          variant={isToday ? "caption-strong" : "caption"}
          tabular
          tone={isToday ? "primary" : "secondary"}
        >
          {String(d.getUTCDate()).padStart(2, "0")}
        </Text>
      </div>
      <div
        className={`relative aspect-[2/3] w-full overflow-hidden transition-transform duration-[var(--duration-slow)] ease-[var(--ease-standard)] group-hover:-translate-y-1 group-active:translate-y-0 ${
          isToday ? "ring-1 ring-text-primary" : ""
        }`}
      >
        {day.event?.image ? (
          // You, in what you wore. A portrait of a person reads as
          // different from a grid of clothes even at this size, so the
          // week tells you at a glance which days you photographed.
          <DayPhoto
            event={day.event}
            thumb
            sizes="(min-width: 1024px) 12vw, (min-width: 640px) 22vw, 45vw"
            className="h-full w-full bg-surface"
          />
        ) : day.outfit ? (
          // The whole look, clothes and what you wore them with: a day is
          // not the outfit, it is the outfit plus the shoes and
          // accessories you actually put on.
          <OutfitCollage
            garments={day.outfit.garments}
            accessories={day.extras}
            sizes="(min-width: 1024px) 12vw, (min-width: 640px) 22vw, 45vw"
            className="h-full w-full"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-surface text-text-secondary">
            <Icon name="plus" size={16} />
          </div>
        )}
      </div>
      {/* A caption under a 42px stamp is an ellipsis, so the phone goes
          without one: the photograph already says which outfit it is. */}
      <Text
        variant="small"
        italic
        tone="secondary"
        className="font-serif lowercase mt-1.5 truncate hidden sm:block"
      >
        {title ?? t("plan")}
      </Text>
    </Card>
  );
}

function DayPickerSheet({
  dayISO,
  savedOutfits,
  paletteMap,
  assignedOutfitId,
  numbers,
  onPick,
  onBack,
  onClose,
}: {
  dayISO: string;
  savedOutfits: SavedOutfit[];
  paletteMap: Map<number, SanzoPalette>;
  assignedOutfitId: string | null;
  numbers: Record<string, number>;
  onPick: (outfitId: string) => void;
  onBack?: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("outfits");
  const locale = useLocale();
  const label = longDayLabel(dayISO, locale);

  return (
    <Sheet
      onClose={onClose}
      size="xl"
      fill
      onBack={onBack}
      backLabel={t("back")}
      label={`${t("plan")} ${label}`}
      header={
        <div className="flex flex-col gap-1">
          <Text variant="caption">{t("plan")}</Text>
          {/* first-letter, not capitalize: "diumenge, 23 d'agost" must
              not become "D'agost". */}
          <h2 className="type-title first-letter:uppercase">{label}</h2>
        </div>
      }
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-8">
        {savedOutfits.map((outfit) => (
          <OutfitTile
            key={outfit.id}
            outfit={outfit}
            palette={paletteMap.get(outfit.paletteId) ?? null}
            index={(numbers[outfit.id] ?? 1) - 1}
            mark={outfit.id === assignedOutfitId ? t("planned") : null}
            onOpen={() => onPick(outfit.id)}
          />
        ))}
      </div>
    </Sheet>
  );
}
