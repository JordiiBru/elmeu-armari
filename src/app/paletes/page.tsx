import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PaletteChip } from "@/components/PaletteChip";
import { paletteColors } from "@/lib/colors";
import { PaletteTabs } from "@/components/PaletteTabs";
import { EmptyState, Heading, Icon, PageContainer, SectionHeader, Stack } from "@/components/ui";
import { requireUserId } from "@/lib/auth/session";
import type { OwnedPalette } from "@/lib/outfits/owned-palettes";
import { loadOwnedPalettes } from "./wardrobe";

export const dynamic = "force-dynamic";

/** The palettes your clothes make, as a box of colour chips: the ones whose
 * colours you all have, then the ones a single colour away. The rest are folded: two
 * colours short is hardly a palette you have. A chip opens its outfits. */
export default async function PaletesPage() {
  const t = await getTranslations("ownedPalettes");
  const { owned } = await loadOwnedPalettes(await requireUserId());
  const groups = [
    { key: "complete", items: owned.filter((p) => p.missing.length === 0) },
    { key: "oneShort", items: owned.filter((p) => p.missing.length === 1) },
  ] as const;
  const rest = owned.filter((p) => p.missing.length > 1);

  return (
    <PageContainer width="wide">
      <SectionHeader title={t("title")} className="!pb-4" />
      <PaletteTabs current="mine" />
      <Link
        href="/compra"
        className="mb-8 flex h-11 items-center justify-center border border-border-strong px-5 type-small outline-none transition-colors duration-[var(--duration-base)] hover:bg-elevated focus-visible:ring-1 focus-visible:ring-focus-ring sm:w-fit"
      >
        {t("shouldIBuy")}
      </Link>
      {owned.length === 0 ? (
        <EmptyState title={t("empty")} hint={t("emptyHint")} />
      ) : (
        <Stack gap={8}>
          {groups.map(
            (group) =>
              group.items.length > 0 && (
                <Stack key={group.key} as="section" gap={4}>
                  <Heading level="title" as="h2">
                    {t(group.key)}
                  </Heading>
                  <ChipGrid items={group.items} />
                </Stack>
              ),
          )}
          {rest.length > 0 && (
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between border-y border-border font-serif type-subtitle text-text-secondary outline-none transition-colors duration-[var(--duration-base)] hover:text-text-primary focus-visible:ring-1 focus-visible:ring-focus-ring [&::-webkit-details-marker]:hidden">
                {t("moreShort")}
                <Icon name="chevron-down" size={16} className="transition-transform group-open:rotate-180" />
              </summary>
              <div className="pt-6">
                <ChipGrid items={rest} />
              </div>
            </details>
          )}
        </Stack>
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
            <PaletteChip id={p.palette.id} colors={paletteColors(p.palette)} missing={p.missing} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
