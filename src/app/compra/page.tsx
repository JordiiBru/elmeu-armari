import { getTranslations } from "next-intl/server";
import { findAllGarments } from "@/lib/prendas/service";
import { sortByWardrobeOrder } from "@/lib/prendas/filtering";
import { PaletteTabs } from "@/components/PaletteTabs";
import { ShoppingAdvisor } from "@/components/ShoppingAdvisor";
import { PageContainer, SectionHeader } from "@/components/ui";
import { requireUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/**
 * A view, not a record: a piece you do not own yet is scored against the
 * whole wardrobe in the browser, and nothing is saved. Clean or dirty does
 * not matter, you are buying for every day, not for today.
 */
export default async function CompraPage() {
  const t = await getTranslations("ownedPalettes");
  const garments = sortByWardrobeOrder(await findAllGarments(await requireUserId()));

  return (
    <PageContainer width="wide">
      <SectionHeader title={t("title")} className="!pb-4" />
      <PaletteTabs current="shopping" />
      <ShoppingAdvisor garments={garments} />
    </PageContainer>
  );
}
