"use client";

import Image from "next/image";

/**
 * Brand wordmark. Theme-aware: the light logo (dark text) shows on light
 * themes and the white-text logo shows on dark themes (dark, contrast).
 * Both are rendered and toggled with CSS (see `.brand-logo-*` in globals.css)
 * so there is no theme flash or client bootstrap.
 */
export function BrandLogo({
  className = "",
  alt = "Dataspace GovernanceOps AI",
  height,
  width,
}: {
  className?: string;
  alt?: string;
  height?: number;
  width?: number;
}) {
  const h = height ?? 32;
  const w = width ?? 140;
  return (
    <span
      className={`relative inline-flex shrink-0 ${className}`}
      style={{ height: `${h}px`, width: `${w}px` }}
    >
      <Image
        src="/dataspace-wordmark-light.png"
        alt={alt}
        fill
        sizes={`${w}px`}
        className="brand-logo-light object-contain object-left"
        priority
      />
      <Image
        src="/dataspace-wordmark-dark.png"
        alt=""
        aria-hidden
        fill
        sizes={`${w}px`}
        className="brand-logo-dark object-contain object-left"
        priority
      />
    </span>
  );
}
