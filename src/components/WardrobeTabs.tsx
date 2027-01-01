import Link from "next/link";
import { useTranslations } from "next-intl";

/** The wardrobe seen two ways: its pieces, or the palettes they make. */
export function WardrobeTabs({ current }: { current: "pieces" | "palettes" }) {
  const t = useTranslations("ownedPalettes");
  const tabs = [
    { key: "pieces", href: "/armari" },
    { key: "palettes", href: "/paletes" },
  ] as const;
  return (
    <nav aria-label={t("tabs.label")} className="mb-8 flex gap-6 border-b border-border">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === current ? "page" : undefined}
          className={`-mb-px inline-flex min-h-11 items-center border-b font-serif type-subtitle outline-none transition-colors duration-[var(--duration-base)] focus-visible:ring-1 focus-visible:ring-focus-ring ${
            tab.key === current
              ? "border-border-strong text-text-primary"
              : "border-transparent text-text-secondary hover:text-text-primary"
          }`}
        >
          {t(`tabs.${tab.key}`)}
        </Link>
      ))}
    </nav>
  );
}
