import { getTranslations } from "next-intl/server";
import { sortByWardrobeOrder } from "@/lib/prendas/filtering";
import { PaletteTabs } from "@/components/PaletteTabs";
import { ShoppingAdvisor } from "@/components/ShoppingAdvisor";
import { PageContainer, SectionHeader } from "@/components/ui";
import { requireUserId } from "@/lib/auth/session";
import { recommendPurchases } from "@/lib/outfits/purchases";
import { loadOwnedPalettes } from "../paletes/wardrobe";

export const dynamic = "force-dynamic";

/**
 * A view, not a record: what would close the palettes a single colour away,
 * then a check of any colour against the whole wardrobe, run in the browser.
 * Nothing is saved. Clean or dirty does
 * not matter, you are buying for every day, not for today.
 */
export default async function CompraPage() {
  const t = await getTranslations("ownedPalettes");
  const { garments, pool, owned } = await loadOwnedPalettes(await requireUserId());

  return (
    <PageContainer width="wide">
      <SectionHeader title={t("title")} className="!pb-4" />
      <PaletteTabs current="shopping" />
      <ShoppingAdvisor garments={sortByWardrobeOrder(garments)} purchases={recommendPurchases(owned, pool)} />
    </PageContainer>
  );
}
