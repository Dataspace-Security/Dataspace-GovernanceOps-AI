"use client";

import Link from "next/link";
import { useTranslations, useLocale } from "next-intl";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeLayoutSwitcher } from "@/components/ThemeLayoutSwitcher";
import { useState } from "react";

export function LandingNavbar() {
  const t = useTranslations("landing");
  const locale = useLocale();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: `/${locale}/compliance`, label: t("nav.assessments") },
    { href: `/${locale}/reports`, label: t("nav.insights") },
    { href: `/${locale}/iso`, label: t("nav.iso") },
    { href: `/${locale}/training`, label: t("nav.training") },
  ];

  return (
    <nav className="sticky top-0 z-50 border-b border-[#00b4aa]/10 bg-[#142a1e]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link href={`/${locale}`} className="flex shrink-0 items-center gap-3">
          <BrandLogo height={32} />
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Right side */}
        <div className="hidden items-center gap-3 md:flex">
          <ThemeLayoutSwitcher />
          <Link
            href={`/${locale}/login`}
            className="rounded-lg bg-[#00b4aa] px-4 py-1.5 text-sm font-semibold text-[#142a1e] transition-colors hover:bg-[#00c9bc]"
          >
            {t("nav.signIn")}
          </Link>
        </div>

        {/* Mobile toggle */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 text-white/80 hover:text-white md:hidden"
          aria-label="Toggle menu"
        >
          <svg
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            {mobileOpen ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#142a1e] md:hidden">
          <div className="space-y-1 px-4 py-3">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href={`/${locale}/login`}
              onClick={() => setMobileOpen(false)}
              className="mt-2 block rounded-lg bg-[#00b4aa] px-3 py-2 text-center text-sm font-semibold text-[#142a1e]"
            >
              {t("nav.signIn")}
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
