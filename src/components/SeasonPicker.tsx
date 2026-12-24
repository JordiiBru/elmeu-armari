"use client";

import { useTranslations } from "next-intl";
import { toggleSeason } from "@/lib/prendas/season-defaults";
import { SEASONS } from "@/lib/prendas/types";
import type { Season } from "@/lib/prendas/types";
import { Chip } from "@/components/ui";

interface Props {
  value: Season[];
  onChange: (next: Season[]) => void;
}

/** The four seasons as switches; "all year" lights them all. */
export function SeasonPicker({ value, onChange }: Props) {
  const t = useTranslations("labels.season");
  const allYear = value.includes("ALL_YEAR");

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {value.map((s) => (
        <input key={s} type="hidden" name="season" value={s} />
      ))}
      {SEASONS.map((s) => (
        <Chip
          key={s}
          selected={allYear || value.includes(s)}
          onClick={() => onChange(toggleSeason(value, s))}
          className={s === "ALL_YEAR" ? "col-span-full" : undefined}
        >
          {t(s)}
        </Chip>
      ))}
    </div>
  );
}
