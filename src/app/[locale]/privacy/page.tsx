import type { Metadata } from "next";
import { Section } from "@/components/ui";
import {
  LEGAL_NAME,
  PRODUCT_NAME,
  SUPPORT_EMAIL,
  SECURITY_EMAIL,
  REGISTERED_ADDRESS_LINES,
} from "@/lib/company";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <Section>
      <article className="prose-dpdp mx-auto max-w-2xl">
        <h1 className="text-4xl font-bold">Privacy Policy</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Last updated: 24 November 2026
        </p>

        <div className="text-muted-foreground mt-8 space-y-6 text-sm leading-relaxed">
          <Block title="Who we are">
            {PRODUCT_NAME} is operated by {LEGAL_NAME} (registered office:{" "}
            {REGISTERED_ADDRESS_LINES.join(", ")}). We provide a cloud-based
            governance, risk and compliance (GRC) workspace for the DPDP Act,
            2023, SEBI CSCRF and ISO/IEC 27001:2022. We are a Data Fiduciary for
            the personal data we process; the personal data of your
            organisation&apos;s data principals is processed by you, and the
            service helps you manage it.
          </Block>
          <Block title="What we collect">
            Account: your name, work email and a securely hashed password (or,
            where enabled, sign-in via Google or Microsoft, which shares your
            email with us). Organisation: your organisation&apos;s details, team
            members and their roles, and the plan you subscribe to. Service
            content: the assessments, control answers, evidence and files,
            registers, consent records and rights requests your team enters.
            Consent and rights-request features can also record data-principal
            identifiers (typically email) on behalf of your organisation.
            Technical: device, browser and IP information used to run and secure
            the service.
          </Block>
          <Block title="Why we process it">
            To provide the subscription you chose, create and protect your
            account, run the GRC features your organisation uses, process
            payments, send service and security notices, prevent abuse, and meet
            our legal obligations. We do not sell personal data.
          </Block>
          <Block title="Sharing with service providers">
            Payments are processed by Cashfree; we do not store card numbers.
            The AI assistant (where enabled) sends prompts to a third-party AI
            provider. Transactional email is sent through a third-party email
            provider. Error tracking and performance data may be sent to our
            monitoring tools where configured. Data is stored in managed
            Postgres and file storage. Where the law requires it, or on a valid
            legal request, we may share data with authorities.
          </Block>
          <Block title="Your rights">
            Under the DPDP Act, 2023, you can access and correct your personal
            data, raise a grievance, and request erasure — and in some cases
            nominate a person to exercise rights on your behalf. Use the contact
            details below or your account settings. We also provide a
            data-export and account-deletion feature in the service.
          </Block>
          <Block title="Retention">
            We keep account and billing data for the life of your subscription
            plus any period required for tax and legal obligations. Content you
            enter is deleted when your organisation deletes it or when your
            account is closed, apart from data we must retain by law.
          </Block>
          <Block title="Security">
            We use hashed passwords, encrypted transport (TLS), least-privilege
            access, audit logging of sensitive actions, and tenant isolation
            between organisations.
          </Block>
          <Block title="Contact">
            Data-protection questions and grievances: {SUPPORT_EMAIL}. Report a
            security vulnerability: {SECURITY_EMAIL}. Write to us at{" "}
            {LEGAL_NAME}, {REGISTERED_ADDRESS_LINES.join(", ")}.
          </Block>
        </div>

        <p className="text-muted-foreground mt-8 text-xs">
          This policy describes our own data practices as operator of{" "}
          {PRODUCT_NAME} and is not legal advice. It complements the DPDP data
          protection policies your organisation writes for its own data
          principals.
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
