"use client";

import Image from "next/image";

const LOGO_SIZE = 40;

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
        src="/dss-logo-black.png"
        alt={alt}
        fill
        sizes={`${w}px`}
        className="object-contain object-left"
        priority
      />
    </span>
  );
}
