"use client";

import {
  ShieldCheck,
  Lock,
  Server,
  FileCheck,
  Globe,
  Award,
  BadgeCheck,
  Eye,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";

const COMPLIANCE_BADGES = [
  {
    icon: ShieldCheck,
    title: "SOC 2 Type II",
    body: "Independently audited. Strict access controls, encryption and availability.",
    color: "from-emerald-500/15 to-emerald-500/0",
    iconColor: "text-emerald-500",
    bg: "bg-emerald-500/10",
  },
  {
    icon: Lock,
    title: "AES-256 at rest",
    body: "Data encrypted at rest with TLS 1.3 in transit. No exception.",
    color: "from-blue-500/15 to-blue-500/0",
    iconColor: "text-blue-500",
    bg: "bg-blue-500/10",
  },
  {
    icon: Eye,
    title: "Zero AI training",
    body: "Your data is never used to train AI models. Ever. Region-pinned storage.",
    color: "from-violet-500/15 to-violet-500/0",
    iconColor: "text-violet-500",
    bg: "bg-violet-500/10",
  },
  {
    icon: Server,
    title: "Region-pinned",
    body: "Choose India (Mumbai) or global. Data stays where regulators expect.",
    color: "from-amber-500/15 to-amber-500/0",
    iconColor: "text-amber-500",
    bg: "bg-amber-500/10",
  },
  {
    icon: FileCheck,
    title: "Audit-ready exports",
    body: "Statutory reports in PDF, Excel, ZIP. Statutory-grade timestamps.",
    color: "from-rose-500/15 to-rose-500/0",
    iconColor: "text-rose-500",
    bg: "bg-rose-500/10",
  },
  {
    icon: Globe,
    title: "RBAC + SCIM",
    body: "Role-based access with SSO, SCIM provisioning and just-in-time access.",
    color: "from-cyan-500/15 to-cyan-500/0",
    iconColor: "text-cyan-500",
    bg: "bg-cyan-500/10",
  },
];

export function ComplianceBadges() {
  return (
    <section className="bg-surface-muted/40 relative py-20 sm:py-28">
      <div className="layout-container">
        <div className="mx-auto max-w-3xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <span className="bg-primary/10 text-primary inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold tracking-wider uppercase">
              <Award className="h-3.5 w-3.5" />
              Trust & security
            </span>
            <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
              Built for the{" "}
              <span className="from-primary to-accent bg-gradient-to-br bg-clip-text text-transparent">
                highest regulatory bar
              </span>
            </h2>
            <p className="text-muted-foreground mt-5 text-base sm:text-lg">
              Architecture, controls and reporting designed by compliance and
              security professionals. Every control has evidence.
            </p>
          </motion.div>
        </div>

        <div className="mt-14 grid gap-5 sm:mt-20 sm:grid-cols-2 lg:grid-cols-3">
          {COMPLIANCE_BADGES.map((badge, i) => {
            const Icon = badge.icon;
            return (
              <motion.div
                key={badge.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.5, delay: i * 0.08 }}
                className="group border-border bg-card hover:shadow-lift relative overflow-hidden rounded-2xl border p-6 shadow-sm transition-all hover:-translate-y-1"
              >
                <div
                  aria-hidden
                  className={`absolute inset-0 bg-gradient-to-br ${badge.color} opacity-0 transition-opacity group-hover:opacity-100`}
                />
                <div className="relative">
                  <div
                    className={`inline-grid h-12 w-12 place-items-center rounded-xl ${badge.bg}`}
                  >
                    <Icon className={`h-6 w-6 ${badge.iconColor}`} />
                  </div>
                  <h3 className="mt-4 text-lg font-bold tracking-tight">
                    {badge.title}
                  </h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                    {badge.body}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ROIComparison() {
  const t = useTranslations("Home");
  return (
    <section className="relative py-20 sm:py-28">
      <div className="layout-container">
        <div className="mx-auto max-w-3xl text-center">
          <span className="bg-success/10 text-success inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold tracking-wider uppercase">
            <BadgeCheck className="h-3.5 w-3.5" />
            {t("roiEyebrow") || "Why teams switch"}
          </span>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
            {t("roiTitle") || "Cut compliance cost. Cut audit cost. Cut risk."}
          </h2>
          <p className="text-muted-foreground mt-5 text-base sm:text-lg">
            {t("roiSubtitle") ||
              "Real numbers from teams that switched from manual spreadsheets and consultants to GovernanceOps AI."}
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {[
            {
              before: "1,200+ hours",
              beforeLabel: "manual evidence collection per audit",
              after: "12 minutes",
              afterLabel: "export everything in one click",
              metric: "60×",
              metricLabel: "faster",
            },
            {
              before: "₹85L+",
              beforeLabel: "average annual consultant fees",
              after: "₹12L",
              afterLabel: "all-in platform + 1 part-time analyst",
              metric: "85%",
              metricLabel: "lower",
            },
            {
              before: "30+ days",
              beforeLabel: "to onboard a new framework",
              after: "Day 1",
              afterLabel: "every framework comes with controls pre-mapped",
              metric: "30×",
              metricLabel: "faster",
            },
          ].map((row, i) => (
            <motion.div
              key={row.metric}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="border-border from-card via-card to-primary/[0.04] relative overflow-hidden rounded-2xl border bg-gradient-to-br p-7 shadow-sm"
            >
              <div className="text-primary/20 absolute top-4 right-4 text-3xl font-extrabold sm:text-4xl">
                {row.metric}
              </div>
              <p className="text-muted-foreground text-xs font-bold tracking-wider uppercase">
                {row.metricLabel}
              </p>
              <div className="mt-5 space-y-4">
                <div>
                  <p className="text-muted-foreground decoration-danger/40 text-sm line-through decoration-2">
                    {row.before}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {row.beforeLabel}
                  </p>
                </div>
                <div className="border-border border-t pt-4">
                  <p className="text-primary text-2xl font-extrabold">
                    {row.after}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {row.afterLabel}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
