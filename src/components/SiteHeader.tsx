"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import BackLink from "@/components/BackLink";
import { AppMenu } from "@/components/AppMenu";
import { usePageTitleContext } from "@/lib/PageTitleContext";

/**
 * Screen hierarchy. "Back" goes up one level and every screen has a single
 * parent, which is what keeps the button predictable wherever you came
 * from. First-level screens hang from the home page even when another
 * screen links to them sideways (the laundry links to "What do I wear?",
 * which is its sibling, not its child).
 */
const PARENT: { prefix: string; parent: string }[] = [
  { prefix: "/add", parent: "/armari" },
  { prefix: "/edit/", parent: "/armari" },
  { prefix: "/armari/", parent: "/armari" },
  { prefix: "/paletes/", parent: "/paletes" },
  { prefix: "/compra", parent: "/paletes" },
];

function parentOf(pathname: string): string {
  const match = PARENT.find(
    (e) => pathname === e.prefix || pathname.startsWith(e.prefix),
  );
  return match ? match.parent : "/";
}

export default function SiteHeader({
  username,
  locked,
}: {
  username: string | null;
  /** Signed in, but still carrying the temporary password. */
  locked: boolean;
}) {
  const pathname = usePathname();
  // Signed out there is one screen and nowhere above it, and a locked
  // account has only the one it is on, so in both cases the back arrow
  // would bounce off the proxy and land right back here.
  const isHome = pathname === "/" || !username || locked;

  // Back and the account menu are the one constant across every screen —
  // scrolling past them used to mean leaving the way out behind. Flat at
  // rest so it reads exactly as before at the top of the page; the
  // hairline only appears once there is content sliding under it to
  // separate from.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Reported by whatever `SectionHeader` the current page rendered, via
  // `PageTitleSentinel` — a large-title-collapsing-into-the-nav-bar
  // pattern. Hugs the back arrow rather than sitting centred: it is a
  // caption for the control beside it, not a second, competing headline.
  const { title, visible: titleVisible } = usePageTitleContext();
  const showCompactTitle = !!title && !titleVisible;

  return (
    // The two children are both 44px tall, and the placeholder matches
    // them: an empty span made the header 8px shorter on the home screen,
    // so every page you opened from it started by nudging itself down.
    <header
      className={`sticky top-0 z-40 w-full px-6 md:px-10 pt-6 pb-4 flex items-center justify-between bg-background transition-shadow duration-[var(--duration-slow)] ease-[var(--ease-standard)] ${
        scrolled ? "shadow-[var(--shadow-1)]" : "shadow-none"
      }`}
    >
      <div className="flex min-w-0 items-center gap-4">
        {isHome ? (
          <span aria-hidden className="block h-11 w-11 flex-shrink-0" />
        ) : (
          <BackLink href={parentOf(pathname)} />
        )}
        <span
          aria-hidden={!showCompactTitle}
          className={`min-w-0 truncate font-serif type-title transition-[opacity,transform] duration-[var(--duration-base)] ease-[var(--ease-standard)] ${
            showCompactTitle
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-1 pointer-events-none"
          }`}
        >
          {title}
        </span>
      </div>
      <AppMenu username={username} locked={locked} />
    </header>
  );
}
