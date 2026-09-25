import Image from "next/image";
import { BRAND_NAME } from "@/lib/company";
import { cn } from "@/lib/utils";

/** Logo aspect ratio is 2440x713 ≈ 3.42, so width follows height. */
const LOGO_HEIGHT = 18;
const LOGO_WIDTH = Math.round(LOGO_HEIGHT * 3.42);

/**
 * "Powered by <Dataspace Security logo>" — the attribution shown in the footer
 * of every page.
 *
 * Both logo variants render and are toggled by the shared `.brand-logo-light` /
 * `.brand-logo-dark` rules in globals.css, so the mark stays legible on the
 * dark and contrast themes with no client-side theme check. The visible label
 * plus the logo's alt text read as "Powered by Dataspace Security" to a screen
 * reader.
 */
export function PoweredBy({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      Powered by
      <span
        className="relative inline-flex shrink-0"
        style={{ height: LOGO_HEIGHT, width: LOGO_WIDTH }}
      >
        <Image
          src="/dss-logo-black.png"
          alt={BRAND_NAME}
          fill
          sizes={`${LOGO_WIDTH}px`}
          className="brand-logo-light object-contain object-left"
        />
        <Image
          src="/dss-logo-white.png"
          alt=""
          aria-hidden
          fill
          sizes={`${LOGO_WIDTH}px`}
          className="brand-logo-dark object-contain object-left"
        />
      </span>
    </span>
  );
}
