import type { Metadata } from "next";
import { Section } from "@/components/ui";
import {
  LEGAL_NAME,
  BRAND_NAME,
  PRODUCT_NAME,
  SUPPORT_EMAIL,
  REGISTERED_ADDRESS_LINES,
} from "@/lib/company";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <Section>
      <article className="mx-auto max-w-2xl">
        <h1 className="text-4xl font-bold">Terms of Service</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Last updated: 24 November 2026
        </p>

        <div className="text-muted-foreground mt-8 space-y-6 text-sm leading-relaxed">
          <Block title="1. Acceptance">
            By creating an account or using {PRODUCT_NAME}, you agree to these
            terms. If you are using the service on behalf of an organisation,
            you confirm you are authorised to bind that organisation.
          </Block>
          <Block title="2. The service">
            {PRODUCT_NAME} is a cloud-based governance, risk and compliance
            (GRC) workspace. It helps organisations assess and manage readiness
            for the frameworks it covers — currently the DPDP Act, 2023, the
            SEBI Cyber Security and Cyber Resilience Framework and ISO/IEC
            27001:2022 — through structured assessments, a shared control
            library, evidence collection and storage, consent ledgers,
            data-principal request handling, governance registers and
            audit-ready exports, and an AI assistant for policy drafting.
            Framework coverage and features may change as the service evolves.
          </Block>
          <Block title="3. Not legal advice">
            The service and its outputs (readiness scores, gap lists, policy
            drafts, the AI assistant&apos;s responses) are provided for
            operational and educational support only. They are not legal,
            regulatory or professional advice and must not be relied upon as
            such. Consult a qualified professional for advice on your specific
            situation.
          </Block>
          <Block title="4. Accounts, plans & payment">
            The service is offered on a free plan and paid subscription plans
            (monthly or annual billing), and is available for an organisation to
            purchase team access. Payments are processed by our payment
            provider; we do not store card numbers. A paid subscription renews
            automatically unless cancelled before the renewal date, in which
            case it runs to the end of the paid period. Features are available
            per plan; upgrading or downgrading takes effect as described in the
            service. Prices, plans and trial terms may be updated from time to
            time with notice in the service.
          </Block>
          <Block title="5. Acceptable use">
            You agree not to share account credentials, to use the service to
            store unlawful content, or to disrupt or probe the service without
            permission. Vulnerability reports should go to our security inbox
            rather than be exercised against the service.
          </Block>
          <Block title="6. Your content">
            You and your organisation are responsible for the content you enter
            — assessments, answers, evidence and uploaded files. By uploading
            evidence you confirm you have the right to provide it.
            {PRODUCT_NAME} displays that content to your organisation&apos;s
            members and, where you use the external-auditor or export features,
            to the parties you designate.
          </Block>
          <Block title="7. Liability">
            The service is provided “as is”. To the maximum extent permitted by
            law, we are not liable for indirect or consequential losses arising
            from use of the service, its outputs, or any reliance on them.
            Nothing in these terms limits liability for death or personal injury
            caused by negligence, or for fraud.
          </Block>
          <Block title="8. Changes">
            We may update these terms from time to time; material changes will
            be notified through the service or by email before they take effect.
          </Block>
          <Block title="9. Governing law & contact">
            These terms are governed by the laws of India. {LEGAL_NAME},
            {REGISTERED_ADDRESS_LINES.join(", ")}. Questions: {SUPPORT_EMAIL}.
          </Block>
        </div>

        <p className="text-muted-foreground mt-8 text-xs">
          {BRAND_NAME} · {LEGAL_NAME}
        </p>
      </article>
    </Section>
  );
}

function Block({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-foreground mb-2 text-xl font-semibold">{title}</h2>
      <p>{children}</p>
    </section>
  );
}
