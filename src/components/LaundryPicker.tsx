"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { GarmentWithColors } from "@/lib/prendas/types";
import { markDirtyAction, markCleanAction } from "@/app/bugaderia/actions";
import { PieceThumb } from "./PieceThumb";
import { Button, TextButton, IconButton, Icon, EmptyState } from "@/components/ui";

export type Mode = "soil" | "wash";

/** Tiles in the first rows load without waiting for the page to hydrate. */
const EAGER_TILES = 9;

function GarmentPickCard({
  garment,
  index,
  selected,
  onToggle,
}: {
  garment: GarmentWithColors;
  index: number;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className="group relative flex flex-col gap-2 text-left"
    >
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden border transition-colors duration-[var(--duration-base)] ease-[var(--ease-standard)] ${
          selected ? "border-text-primary border-2" : "border-border"
        }`}
      >
        <PieceThumb
          garment={garment}
          thumb
          loading={index < EAGER_TILES ? "eager" : "lazy"}
          className="h-full w-full"
        />
        {selected && (
          <span className="absolute top-1.5 right-1.5 inline-flex bg-text-primary p-1 text-text-inverse">
            <Icon name="check" size={12} />
          </span>
        )}
      </div>
    </button>
  );
}

export function LaundryPicker({
  mode,
  garments,
  emptyAction,
}: {
  mode: Mode;
  garments: GarmentWithColors[];
  /** What to do about an empty pile. */
  emptyAction?: ReactNode;
}) {
  const t = useTranslations("bugaderia.picker");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();

  const toggle = (id: string) => {
    navigator.vibrate?.(10);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(garments.map((g) => g.id)));
  const clearSelection = () => setSelected(new Set());

  /**
   * Stays on the screen. The action revalidates this route, so the
   * pieces you just marked leave the grid on their own — which is both
   * the receipt and the reason to stay: sorting laundry is a handful of
   * passes over the same pile, and leaving the screen after each one
   * meant navigating back in.
   */
  const handleSubmit = () => {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    startTransition(async () => {
      const action = mode === "soil" ? markDirtyAction : markCleanAction;
      await action(ids);
      setSelected(new Set());
    });
  };

  if (garments.length === 0) {
    return <EmptyState title={t(`${mode}.empty`)} action={emptyAction} />;
  }

  return (
    <div className="flex flex-col gap-6 pb-28">
      {/* Three up on a phone is the right thumb-sized target; past that
          the columns keep coming rather than the pieces getting bigger,
          so a full basket stays one screenful. */}
      <div className="panel-enter grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-3">
        {garments.map((garment, index) => (
          <GarmentPickCard
            key={garment.id}
            garment={garment}
            index={index}
            selected={selected.has(garment.id)}
            onToggle={() => toggle(garment.id)}
          />
        ))}
      </div>

      {mode === "wash" && (
        <TextButton type="button" tone="secondary" onClick={selectAll} className="self-start">
          {t("wash.didLaundry")}
        </TextButton>
      )}

      {/* Two controls, no sentences: at 375px a counter, a "clear all" and
          a five-word verb do not share a row, and the count means more
          inside the action than beside it. */}
      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background">
          {/* Same measure and gutters as PageContainer, so the two
              controls sit on the same edges as the grid above them. */}
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-4 md:px-10">
            {/* Next to a filled primary button a bare 18px hairline cross
                read as decoration. Bordered so it is legibly a control,
                and in the danger ink because what it does is throw the
                selection away. */}
            <IconButton
              type="button"
              onClick={clearSelection}
              disabled={pending}
              label={t("clearSelection")}
              className="border border-border text-danger hover:border-danger hover:text-danger"
            >
              <Icon name="close" size={18} />
            </IconButton>
            <Button
              type="button"
              size="lg"
              onClick={handleSubmit}
              loading={pending}
              loadingText={t(`${mode}.submitting`)}
            >
              {/* One text run: as separate flex children the browser trims
                  the space around the separator. */}
              <span className="tabular-nums">
                {t(`${mode}.submit`)} · {selected.size}
              </span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
