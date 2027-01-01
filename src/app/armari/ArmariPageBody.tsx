import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { findAllGarments } from "@/lib/prendas/service";
import { getCurrentSeason } from "@/lib/prendas/season";
import { ArmariGrid } from "@/components/ArmariGrid";
import { WardrobeTabs } from "@/components/WardrobeTabs";
import { PageContainer, SectionHeader, GridSkeleton } from "@/components/ui";
import { requireUserId } from "@/lib/auth/session";

/**
 * Shared body of `/armari`. Rendered both by the plain list route and by
 * `/armari/[slug]` (the non-intercepted fallback for direct/deep links to a
 * garment) so a hard refresh on a garment URL shows the same list-behind-
 * modal layout as a client-side navigation into the intercepted route.
 *
 * One grid, and a way across to the palettes these pieces make (`/paletes`).
 * Combining used to be a tab here and is now an action
 * on a piece, inside its modal, which is the only place a piece lives;
 * saved outfits used to be another tab and now live in "què em poso?".
 */
export async function ArmariPageBody() {
  const t = await getTranslations("armari");
  const garments = await findAllGarments(await requireUserId());

  return (
    <PageContainer width="wide">
      <SectionHeader
        title={t("title")}
        // The count lives in the filter bar ("43 / 44"); saying it here too
        // was the same fact twice.
        subtitle={garments.length === 0 ? t("empty") : undefined}
        className="!pb-4"
      />
      {garments.length > 0 && <WardrobeTabs current="pieces" />}

      <Suspense fallback={<GridSkeleton />}>
        <ArmariGrid garments={garments} currentSeason={getCurrentSeason()} />
      </Suspense>
    </PageContainer>
  );
}
