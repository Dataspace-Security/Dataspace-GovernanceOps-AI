import { useTranslations } from "next-intl";
import { BrandLogo } from "@/components/BrandLogo";
import { Link } from "@/i18n/navigation";
import { ShieldCheck } from "lucide-react";
import { PoweredBy } from "@/components/PoweredBy";
import { COPYRIGHT_LINE } from "@/lib/company";

export function Footer() {
  const t = useTranslations("Footer");
  const tn = useTranslations("Nav");

  return (
    <footer className="border-border bg-surface-muted text-card-foreground mt-auto border-t">
      <div className="layout-container grid gap-10 py-14 md:grid-cols-6">
        <div className="md:col-span-2">
          <div className="mb-3">
            <BrandLogo alt={tn("brand")} />
          </div>
          <p className="text-muted-foreground max-w-sm text-sm">
            {t("tagline")}
          </p>
          <p className="border-border bg-card text-muted-foreground mt-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs">
            <ShieldCheck
              className="text-success h-3.5 w-3.5"
              aria-hidden="true"
            />
            {t("disclaimer")}
          </p>
        </div>

        <FooterCol title={t("platform")}>
          <FooterLink href="/compliance">{tn("compliance")}</FooterLink>
          <FooterLink href="/governance">{tn("governance")}</FooterLink>
          <FooterLink href="/reports">{tn("reports")}</FooterLink>
        </FooterCol>

        <FooterCol title={t("product")}>
          <FooterLink href="/frameworks">Products</FooterLink>
          <FooterLink href="/features">{tn("features")}</FooterLink>
          <FooterLink href="/docs">Documentation</FooterLink>
          <FooterLink href="/pricing">{tn("pricing")}</FooterLink>
        </FooterCol>

        <FooterCol title={t("company")}>
          <FooterLink href="/about">{tn("about")}</FooterLink>
          <FooterLink href="/contact">{tn("contact")}</FooterLink>
        </FooterCol>

        <FooterCol title={t("legal")}>
          <FooterLink href="/legal">Legal &amp; Company Information</FooterLink>
          <FooterLink href="/privacy">{t("privacy")}</FooterLink>
          <FooterLink href="/terms">{t("terms")}</FooterLink>
        </FooterCol>
      </div>

      <div className="border-border border-t py-6">
        <div className="layout-container text-muted-foreground flex flex-col items-center justify-between gap-2 text-xs sm:flex-row">
          <p>
            {COPYRIGHT_LINE} {t("rights")}
          </p>
          <PoweredBy className="font-medium" />
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-3 text-sm font-bold">{title}</p>
      <ul className="text-muted-foreground space-y-2.5 text-sm">{children}</ul>
    </div>
  );
}

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="hover:text-foreground transition">
        {children}
      </Link>
    </li>
  );
}
