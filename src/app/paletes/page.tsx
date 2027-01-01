import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PaletteChip } from "@/components/PaletteChip";
import { WardrobeTabs } from "@/components/WardrobeTabs";
import { EmptyState, Heading, PageContainer, SectionHeader, Stack } from "@/components/ui";
import { requireUserId } from "@/lib/auth/session";
import type { OwnedPalette } from "@/lib/outfits/owned-palettes";
import { loadOwnedPalettes } from "./wardrobe";

export const dynamic = "force-dynamic";

/** The wardrobe as a box of colour chips: every palette its clothes make,
 * the ones worn whole first. A chip opens its outfits. */
export default async function PaletesPage() {
  const t = await getTranslations("ownedPalettes");
  const tArmari = await getTranslations("armari");
  const { owned } = await loadOwnedPalettes(await requireUserId());
  const groups = [
    { key: "complete", items: owned.filter((p) => p.complete) },
    { key: "partial", items: owned.filter((p) => !p.complete) },
  ] as const;

  return (
    <PageContainer width="wide">
      <SectionHeader title={tArmari("title")} className="!pb-4" />
      <WardrobeTabs current="palettes" />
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
            <PaletteChip palette={p.palette} worn={p.worn} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
