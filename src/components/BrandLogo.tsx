"use client";

import Image from "next/image";

const LOGO_SIZE = 40; // 10×10 at Tailwind default scale, readable next to search

export function BrandLogo({
  className = "",
  alt = "Dataspace GovernanceOps AI",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    <span
      className={`relative inline-flex h-[32px] w-[140px] shrink-0 ${className}`}
    >
      <Image
        src="/dss-logo-black.png"
        alt={alt}
        fill
        sizes="140px"
        className="object-contain object-left"
        priority
      />
    </span>
  );
}
