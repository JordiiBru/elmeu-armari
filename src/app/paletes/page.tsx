import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PaletteChip } from "@/components/PaletteChip";
import { paletteColors } from "@/lib/colors";
import { PaletteTabs } from "@/components/PaletteTabs";
import { EmptyState, PageContainer, SectionHeader } from "@/components/ui";
import { requireUserId } from "@/lib/auth/session";
import type { OwnedPalette } from "@/lib/outfits/owned-palettes";
import { loadOwnedPalettes } from "./wardrobe";

export const dynamic = "force-dynamic";

/** The palettes your clothes make, as a box of colour chips: the ones worn
 * whole, then the ones a single colour away, with nothing written between
 * them because the squares on each chip say it. The rest wait behind "see
 * more": two colours short is hardly a palette you have. */
export default async function PaletesPage() {
  const t = await getTranslations("ownedPalettes");
  const { owned } = await loadOwnedPalettes(await requireUserId());
  const near = owned.filter((p) => p.palette.colores.length - p.worn.length <= 1);
  const rest = owned.slice(near.length);

  return (
    <PageContainer width="wide">
      <SectionHeader title={t("title")} className="!pb-4" />
      <PaletteTabs current="mine" />
      {owned.length === 0 ? (
        <EmptyState title={t("empty")} hint={t("emptyHint")} />
      ) : (
        <>
          <ChipGrid items={near.length > 0 ? near : rest} />
          {near.length > 0 && rest.length > 0 && (
            <details className="group pt-6">
              <summary className="flex h-11 cursor-pointer list-none items-center justify-center border border-border-strong type-small outline-none transition-colors duration-[var(--duration-base)] hover:bg-elevated focus-visible:ring-1 focus-visible:ring-focus-ring group-open:hidden sm:mx-auto sm:w-48 [&::-webkit-details-marker]:hidden">
                {t("more")}
              </summary>
              <ChipGrid items={rest} />
            </details>
          )}
        </>
      )}
    </PageContainer>
  );
}

function ChipGrid({ items }: { items: OwnedPalette[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6 lg:grid-cols-4">
      {items.map((p) => (
        <li key={p.palette.id}>
          <Link
            href={`/paletes/${p.palette.id}`}
            className="block h-full outline-none transition-transform duration-[var(--duration-base)] ease-[var(--ease-standard)] hover:-translate-y-0.5 focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background motion-reduce:transition-none"
          >
            <PaletteChip id={p.palette.id} colors={paletteColors(p.palette)} worn={p.worn} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
