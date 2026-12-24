import type { ReactNode } from "react";
import { Heading } from "./Heading";
import { Text } from "./Text";
import { Stack } from "./Stack";
import { PageTitleSentinel } from "@/components/PageTitleSentinel";

type Level = "hero" | "title-xl" | "title";

interface Props {
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  /** Sits right after the title, e.g. an InfoHint when there is no subtitle. */
  aside?: ReactNode;
  level?: Level;
  className?: string;
}

/**
 * Canonical page header: optional caption eyebrow, serif heading, and
 * optional italic subtitle. Used by every top-level route.
 */
export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  aside,
  level = "hero",
  className,
}: Props) {
  const heading = <Heading level={level}>{title}</Heading>;
  return (
    <Stack as="header" gap={2} className={`pt-2 pb-8 md:pb-10 ${className ?? ""}`}>
      {eyebrow && <Text variant="caption">{eyebrow}</Text>}
      <PageTitleSentinel title={title}>
        {aside ? (
          // Inline, so the aside follows the last line of a wrapped title
          // instead of the far edge of the row.
          <div>
            <Heading level={level} className="inline">
              {title}
            </Heading>
            <span className="ml-2 inline-block align-baseline">{aside}</span>
          </div>
        ) : (
          heading
        )}
      </PageTitleSentinel>
      {subtitle && (
        <Text variant="subtitle" tone="secondary" as="p" className="max-w-lg leading-relaxed">
          {subtitle}
        </Text>
      )}
    </Stack>
  );
}
