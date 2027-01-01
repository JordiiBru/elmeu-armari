"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { saveOutfitAction } from "@/app/outfits/actions";
import type { SanzoPalette } from "@/lib/outfits/types";
import type { GarmentWithColors } from "@/lib/prendas/types";
import { OutfitCollage, paletteName } from "./OutfitTile";
import { Button, Icon, Text, useToast } from "@/components/ui";

export interface DiscoverRow {
  palette: SanzoPalette;
  /** Each look as indices into `pieces`. */
  looks: number[][];
}

/** How much of the next palette shows under the current screen: its
 * colour strip, which is what says there is more below without a word. */
const PEEK = 20;
/** Screens mounted on each side of the one in view, both ways. */
const NEAR = 1;

const smooth = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

const clothesKey = (ids: string[]) => [...ids].sort().join(",");

const hideScrollbar = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/**
 * A feed of looks, one to a screen: down is the next palette, sideways
 * another look on the same one. Both are native scroll-snap, so a swipe,
 * a wheel, a trackpad and the keyboard all move it, and a reduced-motion
 * setting is honoured by the browser. Only the screens next to the one in
 * view are mounted; the rest are empty boxes of the right size, so the
 * scroll positions hold.
 */
export function DiscoverFeed({
  pieces,
  rows,
  savedClothes,
}: {
  pieces: GarmentWithColors[];
  rows: DiscoverRow[];
  savedClothes: string[];
}) {
  const t = useTranslations("discover");
  const feedRef = useRef<HTMLDivElement>(null);
  const rowEls = useRef(new Map<number, HTMLDivElement>());
  const [row, setRow] = useState(0);
  // Where each row was left, so coming back to it lands on the same look.
  const [cols, setCols] = useState<Record<number, number>>({});
  const [saved, setSaved] = useState(() => new Set(savedClothes));

  const stepHeight = useCallback(() => {
    const feed = feedRef.current;
    return feed ? feed.clientHeight - PEEK : 1;
  }, []);

  const onFeedScroll = () => {
    const feed = feedRef.current;
    if (!feed) return;
    const next = Math.round(feed.scrollTop / stepHeight());
    if (next !== row) setRow(next);
  };

  const setCol = useCallback((r: number, c: number) => {
    setCols((prev) => (prev[r] === c ? prev : { ...prev, [r]: c }));
  }, []);

  const goRow = useCallback(
    (r: number) => {
      const feed = feedRef.current;
      if (!feed) return;
      const target = Math.max(0, Math.min(rows.length, r));
      feed.scrollTo({ top: target * stepHeight(), behavior: smooth() });
    },
    [rows.length, stepHeight],
  );

  const goCol = useCallback(
    (r: number, c: number) => {
      const el = rowEls.current.get(r);
      if (!el) return;
      const target = Math.max(0, Math.min(rows[r].looks.length - 1, c));
      el.scrollTo({ left: target * el.clientWidth, behavior: smooth() });
    },
    [rows],
  );

  // Keyboard: arrows and page keys, anywhere on the page but a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [role=menu]")) return;
      const r = row;
      const col = cols[r] ?? 0;
      const moves: Record<string, () => void> = {
        ArrowDown: () => goRow(r + 1),
        PageDown: () => goRow(r + 1),
        ArrowUp: () => goRow(r - 1),
        PageUp: () => goRow(r - 1),
        Home: () => goRow(0),
        ArrowRight: () => r < rows.length && goCol(r, col + 1),
        ArrowLeft: () => r < rows.length && goCol(r, col - 1),
      };
      const move = moves[e.key];
      if (!move) return;
      e.preventDefault();
      move();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [row, cols, goRow, goCol, rows.length]);

  const toast = useToast();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const save = (paletteId: number, ids: string[]) => {
    const key = clothesKey(ids);
    setPendingKey(key);
    startTransition(async () => {
      try {
        await saveOutfitAction(paletteId, ids);
        setSaved((prev) => new Set(prev).add(key));
      } catch {
        toast.show(t("saveFailed"), "danger");
      } finally {
        setPendingKey(null);
      }
    });
  };

  return (
    <div
      ref={feedRef}
      onScroll={onFeedScroll}
      // The header stays: 84 px is its height on every width.
      className={`h-[calc(100dvh-84px)] snap-y snap-mandatory overflow-y-auto overscroll-contain ${hideScrollbar}`}
    >
      {rows.map((r, i) => (
        <section
          key={r.palette.id}
          aria-label={paletteName(r.palette) ?? r.palette.nombre}
          className="snap-start snap-always"
          style={{ height: `calc(100% - ${PEEK}px)` }}
        >
          {Math.abs(i - row) <= NEAR && (
            <Row
              index={i}
              row={r}
              pieces={pieces}
              col={cols[i] ?? 0}
              setCol={setCol}
              goCol={goCol}
              register={(el) => {
                if (el) rowEls.current.set(i, el);
                else rowEls.current.delete(i);
              }}
              saved={saved}
              pendingKey={pendingKey}
              onSave={save}
            />
          )}
        </section>
      ))}
      <section className="flex h-full snap-start flex-col items-center justify-center gap-4 px-6 pb-[env(safe-area-inset-bottom)] text-center">
        <Text as="p" italic tone="secondary" className="font-serif type-subtitle">
          {t("endTitle")}
        </Text>
        <Text as="p" variant="small" tone="muted" italic className="font-serif">
          {t("endHint")}
        </Text>
        <div className="flex flex-wrap items-center justify-center gap-x-6">
          <Button type="button" variant="text" className="min-h-11 font-serif italic type-small" onClick={() => goRow(0)}>
            {t("backToStart")}
          </Button>
          <Link
            href="/avui"
            className="inline-flex min-h-11 items-center font-serif italic type-small text-text-secondary hover:text-text-primary transition-colors duration-[var(--duration-base)]"
          >
            {t("goToBuilder")}
          </Link>
        </div>
      </section>
    </div>
  );
}

function Row({
  index,
  row,
  pieces,
  col,
  setCol,
  goCol,
  register,
  saved,
  pendingKey,
  onSave,
}: {
  index: number;
  row: DiscoverRow;
  pieces: GarmentWithColors[];
  col: number;
  setCol: (row: number, col: number) => void;
  goCol: (row: number, col: number) => void;
  register: (el: HTMLDivElement | null) => void;
  saved: Set<string>;
  pendingKey: string | null;
  onSave: (paletteId: number, ids: string[]) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Back on a row left earlier: straight to its look, without animating.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && col > 0) el.scrollLeft = col * el.clientWidth;
    // Only on mount: afterwards the scroll is what moves `col`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    setCol(index, Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <div
      ref={(el) => {
        ref.current = el;
        register(el);
      }}
      onScroll={onScroll}
      className={`flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain ${hideScrollbar}`}
    >
      {row.looks.map((look, i) => (
        <div key={i} className="h-full w-full shrink-0 snap-start snap-always">
          {Math.abs(i - col) <= NEAR && (
            <LookScreen
              palette={row.palette}
              garments={look.map((p) => pieces[p])}
              position={i}
              total={row.looks.length}
              onStep={(d) => goCol(index, i + d)}
              saved={saved}
              pendingKey={pendingKey}
              onSave={onSave}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function LookScreen({
  palette,
  garments,
  position,
  total,
  onStep,
  saved,
  pendingKey,
  onSave,
}: {
  palette: SanzoPalette;
  garments: GarmentWithColors[];
  position: number;
  total: number;
  onStep: (delta: number) => void;
  saved: Set<string>;
  pendingKey: string | null;
  onSave: (paletteId: number, ids: string[]) => void;
}) {
  const t = useTranslations("discover");
  const ids = useMemo(() => garments.map((g) => g.id), [garments]);
  const key = clothesKey(ids);
  const isSaved = saved.has(key);
  const pending = pendingKey === key;
  const step = "inline-flex h-11 w-11 items-center justify-center text-text-secondary hover:text-text-primary disabled:opacity-0 transition-[color,opacity] duration-[var(--duration-base)] outline-none focus-visible:ring-1 focus-visible:ring-focus-ring";

  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col gap-3 px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-10">
      {/* The strip shares its line with the way sideways, so the name
          below gets the whole width: two Sanzo names do not fit beside a
          counter on a phone. */}
      <div className="flex h-11 shrink-0 items-center gap-2">
        <div aria-hidden className="flex h-3 min-w-0 flex-1">
          {palette.colores.map((hex, i) => (
            <span key={i} className="flex-1" style={{ backgroundColor: hex }} />
          ))}
        </div>
        {total > 1 && (
          <div className="-mr-3 flex shrink-0 items-center">
            <button type="button" className={step} onClick={() => onStep(-1)} disabled={position === 0} aria-label={t("previous")}>
              <Icon name="chevron-left" size={14} />
            </button>
            <Text variant="caption" tone="secondary" tabular as="span">
              {t("position", { index: position + 1, total })}
            </Text>
            <button
              type="button"
              className={step}
              onClick={() => onStep(1)}
              disabled={position === total - 1}
              aria-label={t("next")}
            >
              <Icon name="chevron-right" size={14} />
            </button>
          </div>
        )}
      </div>
      <h2 className="-mt-2 shrink-0 truncate font-serif type-title">{paletteName(palette) ?? palette.nombre}</h2>
      <OutfitCollage
        garments={garments}
        thumb={false}
        sizes="(min-width: 640px) 18rem, 50vw"
        className="min-h-0 flex-1"
      />
      <div className="grid shrink-0 grid-cols-[2fr_3fr] gap-2">
        {isSaved ? (
          <span className="inline-flex h-11 items-center justify-center gap-2 border border-border type-caption-strong text-text-secondary">
            <Icon name="check" size={12} />
            {t("saved")}
          </span>
        ) : (
          <Button
            type="button"
            variant="secondary"
            className="h-11"
            size="sm"
            onClick={() => onSave(palette.id, ids)}
            disabled={pending}
            loading={pending}
            loadingText={t("saving")}
          >
            {t("save")}
          </Button>
        )}
        <Link
          href={`/avui?provar=${ids.join(",")}&paleta=${palette.id}`}
          className="inline-flex h-11 min-w-0 items-center justify-center gap-2 bg-text-primary px-3 type-caption-strong text-text-inverse hover:bg-interactive-hover transition-colors duration-[var(--duration-base)] outline-none focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
        >
          <span className="truncate sm:hidden">{t("tryShort")}</span>
          <span className="truncate max-sm:hidden">{t("tryIt")}</span>
          <Icon name="arrow-right" size={12} className="max-sm:hidden" />
        </Link>
      </div>
    </div>
  );
}
