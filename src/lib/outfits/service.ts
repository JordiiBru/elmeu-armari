import {
  createOutfit,
  findAllOutfits,
  findOutfitByGarmentsAndPalette,
  findOutfitById,
  deleteOutfit as deleteOutfitRow,
  countOutfits,
  setOutfitFavorite as setOutfitFavoriteRow,
  setWornDay,
  clearWornDay,
  findWornEventsInRange,
  findWornEventForDay,
  findWornEventById,
  findWornEventImages,
  setWornEventImage,
  findUnsettledPastWornEvents,
  markWornEventSettled,
} from "./repository";
import { deleteUploadImage } from "@/lib/uploads";
import { findGarmentCategories, markGarmentsDirty } from "@/lib/prendas/service";
import { sortByWardrobeOrder } from "@/lib/prendas/filtering";
import { AUTO_SOIL_CATEGORIES, EXTRA_CATEGORIES } from "@/lib/prendas/types";
import { dirtyGarmentsOf } from "@/lib/bugaderia/laundry";
import { palettes } from "@/lib/colors";
import { dayKey, addDays, dayToISO, today } from "./week";
import { outfitKey } from "./key";
import type { DayEvent, SavedOutfit, WeekDayPlan } from "./types";
import type { GarmentWithColors } from "@/lib/prendas/types";

export { findAllOutfits };

interface WornEventWithGarments {
  id: string;
  date: Date;
  garments: { garment: GarmentWithColors }[];
}

interface OutfitWithGarments {
  id: string;
  name: string | null;
  paletteId: number;
  favorite: boolean;
  createdAt: Date;
  garments: { garment: GarmentWithColors }[];
  wornEvents?: WornEventWithGarments[];
}

/**
 * The join rows come back in insertion order, which is the order the
 * builder happened to pick the pieces in — so the same wardrobe read
 * differently on every card. Sorting here, at the single point every
 * surface goes through, makes a collage, a subtitle and a day cell all
 * read top-down: jersei, samarreta, pantalons, and then what you wore
 * them with.
 */
export function toSavedOutfit(outfit: OutfitWithGarments): SavedOutfit {
  const pieces = sortByWardrobeOrder(outfit.garments.map((og) => og.garment));
  return {
    id: outfit.id,
    name: outfit.name,
    paletteId: outfit.paletteId,
    favorite: outfit.favorite,
    createdAt: outfit.createdAt,
    garments: pieces.filter((g) => !EXTRA_CATEGORIES.has(g.category)),
    accessories: pieces.filter((g) => EXTRA_CATEGORIES.has(g.category)),
    wornEvents: (outfit.wornEvents ?? []).map((w) => ({
      id: w.id,
      date: w.date,
      extras: sortByWardrobeOrder(w.garments.map((wg) => wg.garment)),
    })),
  };
}

function toDayEvent(event: { id: string; image: string | null; updatedAt: Date }): DayEvent {
  return { id: event.id, image: event.image, updatedAt: event.updatedAt };
}

/** Every combination already in the wardrobe, for the combiner to grey
 * out and sink to the bottom of its list. */
export async function findSavedOutfitKeys(userId: string): Promise<string[]> {
  const outfits = await findAllOutfits(userId);
  return outfits.map((o) =>
    outfitKey(o.garments.map((og) => og.garment.id), o.paletteId),
  );
}

async function findSavedOutfitById(userId: string, id: string): Promise<SavedOutfit | null> {
  const outfit = await findOutfitById(userId, id);
  return outfit ? toSavedOutfit(outfit) : null;
}

/**
 * A day is an outfit plus what you wore it with. The clean gate only
 * applies to today: a shirt in the basket on Monday can perfectly well be
 * clean by Thursday, and what is in the basket now says nothing about
 * what was clean last week, when that day is being recorded after the
 * fact.
 *
 * A past day is history, not a plan: it is written already settled, so
 * `settlePastWornEvents` never dirties pieces that have been washed
 * since. Only today's outfit soils its pieces, once the day is over.
 *
 * The extras are filtered here and not only in the picker, same spirit as
 * the washable filter in `markGarmentsDirty` — ids reach this from the
 * client, so the rules have to hold whatever the caller sends.
 */
export async function wearOutfit(
  userId: string,
  outfitId: string,
  date: Date,
  extraIds: string[],
): Promise<void> {
  const outfit = await findSavedOutfitById(userId, outfitId);
  if (!outfit) throw new Error(`Outfit not found: ${outfitId}`);

  const day = dayKey(date);
  const past = day.getTime() < today().getTime();
  if (day.getTime() === today().getTime()) {
    const dirty = dirtyGarmentsOf(outfit);
    if (dirty.length > 0) {
      throw new Error(
        `Outfit ${outfitId} has dirty garments: ${dirty.map((g) => g.id).join(", ")}`,
      );
    }
  }

  const categories = new Map(
    (await findGarmentCategories(userId, extraIds)).map((g) => [g.id, g.category]),
  );
  const garmentIds: string[] = [];
  const seen = new Set<string>();
  for (const id of extraIds) {
    const category = categories.get(id);
    if (!category || !EXTRA_CATEGORIES.has(category) || seen.has(id)) continue;
    seen.add(id);
    garmentIds.push(id);
  }

  await setWornDay(userId, outfitId, day, garmentIds, past);
}

/**
 * Emptying a day destroys the day, and with it the only thing that ever
 * pointed at its photograph — so the file goes with the row. Same for
 * deleting an outfit, which cascades to every day it was worn on.
 */
export async function unassignDay(userId: string, date: Date) {
  const day = dayKey(date);
  const photos = await findWornEventImages(userId, { date: day });
  await clearWornDay(userId, day);
  await Promise.all(photos.map((p) => deleteUploadImage(p.id)));
}

export async function setOutfitFavorite(
  userId: string,
  id: string,
  favorite: boolean,
): Promise<void> {
  await setOutfitFavoriteRow(userId, id, favorite);
}

export async function deleteOutfit(userId: string, id: string) {
  const photos = await findWornEventImages(userId, { outfitId: id });
  const outfit = await deleteOutfitRow(userId, id);
  await Promise.all(photos.map((p) => deleteUploadImage(p.id)));
  return outfit;
}

/**
 * The photo you took of yourself on a day. It belongs to the day and not
 * to the outfit, so it is keyed by the worn event: wearing the same look
 * again is a different morning and gets its own picture.
 */
export async function setDayPhoto(
  userId: string,
  eventId: string,
  filename: string | null,
): Promise<void> {
  await setWornEventImage(userId, eventId, filename);
}

export async function findDayById(userId: string, id: string): Promise<DayEvent | null> {
  const event = await findWornEventById(userId, id);
  return event ? toDayEvent(event) : null;
}

/** Filenames of every day photo, for the export to carry. */
export async function findDayPhotoFilenames(userId: string): Promise<string[]> {
  const rows = await findWornEventImages(userId);
  return rows.map((r) => r.image);
}

/**
 * Wearing an outfit only assigns the day — dirtying is deferred to
 * whenever the app next notices that day has fully passed. Reconsidering
 * same-day (pick outfit A, change your mind, pick outfit B before you've
 * actually left the house) never soils A's pieces, since a day is only
 * ever settled once, strictly after it ends.
 */
export async function settlePastWornEvents(userId: string): Promise<number> {
  const events = await findUnsettledPastWornEvents(userId, today());
  for (const event of events) {
    // Only what one wear actually soils. Trousers are washable but are
    // not dirtied by having been worn — that stays a manual decision.
    const washableIds = event.outfit.garments
      .map((og) => og.garment)
      .filter((g) => AUTO_SOIL_CATEGORIES.has(g.category))
      .map((g) => g.id);
    if (washableIds.length > 0) {
      await markGarmentsDirty(userId, washableIds);
    }
    await markWornEventSettled(userId, event.id);
  }
  return events.length;
}

/**
 * Today's committed day: the outfit (shoes included), and the accessories
 * it is being worn with.
 *
 * Read straight from today rather than off the week plan. The plate used
 * to pick its extras out of the seven days the planner had loaded, which
 * works right up until you page back a week — then the plan no longer
 * contains today and the plate silently lost everything it was worn with.
 */
export async function findTodayWorn(userId: string): Promise<{
  outfitId: string;
  extras: GarmentWithColors[];
  event: DayEvent;
} | null> {
  const event = await findWornEventForDay(userId, today());
  if (!event) return null;
  return {
    outfitId: event.outfitId,
    extras: sortByWardrobeOrder(event.garments.map((wg) => wg.garment)),
    event: toDayEvent(event),
  };
}

/** Always returns exactly 7 entries, Monday first, one per day of the
 * week that `weekStart` falls in — empty days included as `outfit: null`. */
export async function findWeekPlan(userId: string, weekStart: Date): Promise<WeekDayPlan[]> {
  const start = dayKey(weekStart);
  const end = addDays(start, 6);
  const events = await findWornEventsInRange(userId, start, end);
  const byDay = new Map(events.map((e) => [dayToISO(e.date), e]));

  return Array.from({ length: 7 }, (_, i) => {
    const date = dayToISO(addDays(start, i));
    const event = byDay.get(date);
    return {
      date,
      outfit: event ? toSavedOutfit(event.outfit) : null,
      extras: event ? sortByWardrobeOrder(event.garments.map((wg) => wg.garment)) : [],
      event: event ? toDayEvent(event) : null,
    };
  });
}

// Outfit.paletteId is an unchecked FK into sanzo-wada.json (no Palette
// table), so writes must validate it here or orphan palettes slip in.
const VALID_PALETTE_IDS = new Set(palettes.map((p) => p.id));

export async function saveOutfit(
  userId: string,
  data: {
    paletteId: number;
    garmentIds: string[];
  },
) {
  if (!VALID_PALETTE_IDS.has(data.paletteId)) {
    throw new Error(`Unknown paletteId: ${data.paletteId}`);
  }

  // Ids come from the client: every piece has to be in this account's own
  // wardrobe, or an outfit could be built out of someone else's clothes.
  const owned = await findGarmentCategories(userId, data.garmentIds);
  if (owned.length !== new Set(data.garmentIds).size) {
    throw new Error("Outfit references garments outside this wardrobe");
  }
  // Accessories and a coat may be saved with an outfit: the accessories'
  // colour is part of its palette, the coat is what the look is worn
  // with. One coat, as the builder has one box for it.
  if (owned.filter((g) => g.category === "OUTERWEAR").length > 1) {
    throw new Error("An outfit takes one coat at most");
  }

  const existing = await findOutfitByGarmentsAndPalette(userId, data.garmentIds, data.paletteId);
  if (existing) return existing;

  const count = await countOutfits(userId);
  const name = `Outfit #${count + 1}`;
  return createOutfit(userId, { ...data, name });
}
