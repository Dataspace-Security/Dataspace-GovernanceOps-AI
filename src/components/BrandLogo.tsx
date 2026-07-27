"use client";

import Image from "next/image";

const LOGO_SIZE = 36; // px — matches the 9×9 grid (36px = 9 × 4)

export function BrandLogo({
  className = "",
  alt = "Dataspace GovernanceOps AI",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    <span className={`relative inline-grid h-[36px] w-[36px] ${className}`}>
      {/* Light-mode logo (visible when data-theme is not "dark") */}
      <Image
        src="/dss-logo-black.png"
        alt={alt}
        fill
        sizes="36px"
        className="object-contain dark:hidden"
        priority
      />
      {/* Dark-mode logo (visible when data-theme="dark") */}
      <Image
        src="/dss-logo-white.png"
        alt={alt}
        fill
        sizes="36px"
        className="object-contain hidden dark:inline"
        priority
      />
    </span>
  );
}
