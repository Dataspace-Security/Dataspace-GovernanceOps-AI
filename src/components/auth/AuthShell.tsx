import { Check, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { PoweredBy } from "@/components/PoweredBy";

/**
 * Two-column frame for the unified auth flow: a branded product story on the
 * left (hidden on small screens) and the form on the right. Server component —
 * no client state lives here.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-background flex min-h-svh">
      <StoryPanel />

      <section className="flex w-full flex-col px-5 py-6 sm:px-8 lg:w-[45%] xl:px-12">
        <Link href="/" className="inline-flex w-fit lg:invisible">
          <BrandLogo height={32} width={154} />
        </Link>

        <div className="my-auto w-full max-w-md self-center py-8">
          {children}
        </div>

        <footer className="text-muted-foreground flex flex-wrap items-center justify-between gap-3 text-[11px]">
          <PoweredBy />
          <nav aria-label="Legal" className="flex items-center gap-4">
            <Link
              href="/privacy"
              className="hover:text-foreground hover:underline"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="hover:text-foreground hover:underline"
            >
              Terms
            </Link>
            <Link
              href="/contact"
              className="hover:text-foreground hover:underline"
            >
              Contact
            </Link>
          </nav>
        </footer>
      </section>
    </div>
  );
}

function StoryPanel() {
  return (
    <section className="relative hidden w-[55%] overflow-hidden bg-[#17143b] text-white lg:flex lg:flex-col">
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            "radial-gradient(circle at center, white 1px, transparent 1px)",
          backgroundSize: "26px 26px",
        }}
        aria-hidden
      />
      <div
        className="absolute -top-40 -left-32 h-[30rem] w-[30rem] rounded-full bg-violet-500/25 blur-[110px]"
        aria-hidden
      />
      <div
        className="absolute -right-40 -bottom-44 h-[34rem] w-[34rem] rounded-full bg-cyan-400/15 blur-[120px]"
        aria-hidden
      />

      <div className="relative z-10 flex h-full flex-col px-10 py-8 xl:px-16 xl:py-10">
        <Link href="/" className="inline-flex w-fit">
          <BrandLogo height={34} width={164} onDark />
        </Link>

        <div className="my-auto max-w-xl py-10">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden />
            Compliance Operations, Unified
          </div>
          <h2 className="text-4xl leading-[1.08] font-extrabold tracking-tight text-balance xl:text-5xl">
            Build Trust From Your
            <span className="block bg-gradient-to-r from-violet-300 to-cyan-300 bg-clip-text text-transparent">
              Very First Control.
            </span>
          </h2>
          <p className="mt-5 max-w-lg text-sm leading-6 text-white/70 xl:text-base">
            Launch DPDP, SEBI CSCRF and ISO 27001 workspaces, monitor readiness
            and keep every compliance action accountable.
          </p>

          <div className="mt-7 rounded-2xl border border-white/12 bg-white/[0.07] p-4 shadow-2xl backdrop-blur-md xl:p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-xs text-white/55">Compliance Posture</p>
                <p className="mt-1 text-lg font-bold">Workspace Ready</p>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
                <ShieldCheck className="h-5 w-5" aria-hidden />
              </span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              <HeroMetric value="3" label="Frameworks" />
              <HeroMetric value="237" label="Controls" />
              <HeroMetric value="100%" label="Owned" />
            </div>
          </div>

          <ul className="mt-5 grid gap-2 text-xs text-white/75 xl:grid-cols-2">
            <HeroBenefit>Role-Based Workspaces</HeroBenefit>
            <HeroBenefit>Audit-Ready Evidence</HeroBenefit>
            <HeroBenefit>Progress in Real Time</HeroBenefit>
            <HeroBenefit>Privacy-First by Design</HeroBenefit>
          </ul>
        </div>

        <p className="flex items-center gap-2 text-xs text-white/45">
          <LockKeyhole className="h-3.5 w-3.5" aria-hidden />
          Your organisation data stays securely isolated.
        </p>
      </div>
    </section>
  );
}

function HeroMetric({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-white/[0.07] px-3 py-2.5">
      <p className="text-lg font-extrabold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[10px] text-white/50">{label}</p>
    </div>
  );
}

function HeroBenefit({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
      </span>
      {children}
    </li>
  );
}
