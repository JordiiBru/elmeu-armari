"use client";

import type { ComponentPropsWithoutRef } from "react";

interface Props extends ComponentPropsWithoutRef<"button"> {
  selected: boolean;
}

/** An answer as a button: bordered, and filled once chosen. */
export function Chip({ selected, className, ...rest }: Props) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={[
        "inline-flex min-h-11 items-center justify-center border px-4 font-serif text-base outline-none",
        "transition-[background-color,border-color,color,transform] duration-[var(--duration-base)] ease-[var(--ease-standard)] active:scale-[0.98]",
        "focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        selected
          ? "border-text-primary bg-text-primary text-text-inverse"
          : "border-border-strong text-text-primary hover:bg-elevated",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    />
  );
}
