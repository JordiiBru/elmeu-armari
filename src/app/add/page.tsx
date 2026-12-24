import { getTranslations } from "next-intl/server";
import { AddForm } from "@/components/AddForm";
import { requireUserId } from "@/lib/auth/session";
import { findAllGarments } from "@/lib/prendas/service";
import { toSeasonPrecedents } from "@/lib/prendas/season-defaults";
import { PageContainer, SectionHeader } from "@/components/ui";

export default async function AddPage() {
  const userId = await requireUserId();
  const [t, garments] = await Promise.all([getTranslations("add"), findAllGarments(userId)]);

  return (
    <PageContainer width="narrow">
      <SectionHeader
        title={t("title")}
        level="title-xl"
      />
      <AddForm precedents={toSeasonPrecedents(garments)} />
    </PageContainer>
  );
}
