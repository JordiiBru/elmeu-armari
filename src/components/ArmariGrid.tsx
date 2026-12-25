"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { GarmentCard, AddGarmentCard } from "@/components/GarmentCard";
import { filterGarments } from "@/lib/prendas/filtering";
import type { GarmentWithColors, Category, Season } from "@/lib/prendas/types";
import { CATEGORIES, SEASONS } from "@/lib/prendas/types";
import { EmptyState, SegmentedControl, TextButton } from "@/components/ui";

interface Props {
  garments: GarmentWithColors[];
  currentSeason: Season;
}

const ALL = "ALL";

// "All year" is not a season to look at: those pieces are in every one.
const FILTER_SEASONS = SEASONS.filter((s) => s !== "ALL_YEAR");

const GRID = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-12 md:gap-y-16";

export function ArmariGrid({ garments, currentSeason }: Props) {
  const t = useTranslations("armari");
  const tLabel = useTranslations("labels");
  const initialParams = useSearchParams();

  const [category, setCategory] = useState<Category | null>(
    () => CATEGORIES.find((c) => c === initialParams.get("cat")) ?? null,
  );
  // No `season` in the URL is the current one; an empty `season=` is all of
  // them. The default is never written down, so a saved link does not keep
  // showing winter in June.
  const [season, setSeason] = useState<Season | null>(() =>
    initialParams.has("season")
      ? (FILTER_SEASONS.find((s) => s === initialParams.get("season")) ?? null)
      : currentSeason,
  );

  useEffect(() => {
    const params = new URLSearchParams();
    if (category) params.set("cat", category);
    if (season !== currentSeason) params.set("season", season ?? "");
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [category, season, currentSeason]);

  // Only what the wardrobe holds: a category with nothing in it is a tap
  // that leads nowhere.
  const categories = useMemo(() => {
    const owned = new Set(garments.map((g) => g.category));
    return CATEGORIES.filter((c) => owned.has(c) || c === category);
  }, [garments, category]);

  const filtered = useMemo(
    () => filterGarments(garments, { category, season }),
    [garments, category, season],
  );

  if (garments.length === 0) {
    return (
      <div className={GRID}>
        <AddGarmentCard />
      </div>
    );
  }

  return (
    <>
      <div className="mb-8 flex flex-col divide-y divide-border">
        {categories.length > 1 && (
          <SegmentedControl<Category | typeof ALL>
            grid
            className="w-full pb-2"
            ariaLabel={t("category")}
            value={category ?? ALL}
            onChange={(v) => setCategory(v === ALL ? null : v)}
            options={[
              { value: ALL, label: t("allCategories") },
              ...categories.map((c) => ({ value: c, label: tLabel(`category.${c}`) })),
            ]}
          />
        )}
        {/* The count takes the cell the five seasons leave free on a phone. */}
        <div className="relative pt-2">
          <SegmentedControl<Season | typeof ALL>
            grid
            className="w-full"
            ariaLabel={t("season")}
            value={season ?? ALL}
            onChange={(v) => setSeason(v === ALL ? null : v)}
            options={[
              { value: ALL, label: t("allSeasons") },
              ...FILTER_SEASONS.map((s) => ({ value: s, label: tLabel(`season.${s}`) })),
            ]}
          />
          <span className="absolute right-0 bottom-0 inline-flex min-h-11 items-center type-caption tabular-nums">
            {filtered.length} / {garments.length}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t("noResults")}
          hint={t("noResultsHint")}
          action={
            <TextButton
              type="button"
              tone="secondary"
              onClick={() => {
                setCategory(null);
                setSeason(null);
              }}
            >
              {t("clearFilters")}
            </TextButton>
          }
        />
      ) : (
        <div className={GRID}>
          <AddGarmentCard />
          {filtered.map((garment, i) => (
            <GarmentCard key={garment.id} garment={garment} index={i} />
          ))}
        </div>
      )}
    </>
  );
}
