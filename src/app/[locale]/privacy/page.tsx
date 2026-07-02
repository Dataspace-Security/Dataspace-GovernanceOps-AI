import type { Metadata } from "next";
import { Section } from "@/components/ui";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <Section>
      <article className="prose-dpdp mx-auto max-w-2xl">
        <h1 className="text-4xl font-bold">Privacy Notice</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Last updated: 5 June 2026
        </p>

        <div className="text-muted-foreground mt-8 space-y-6 text-sm leading-relaxed">
          <Block title="Who we are">
            Dataspace GovernanceOps AI provides online training on India&apos;s
            Digital Personal Data Protection Act, 2023. For the personal data we
            collect from learners, we act as a Data Fiduciary.
          </Block>
          <Block title="What we collect (data minimisation)">
            We collect only what we need to provide the service: your name and
            email; a securely hashed password (for email/password accounts);
            your learning progress; and payment essentials processed by our
            payment provider. We do not sell your data.
          </Block>
          <Block title="Why we use it (purpose & consent)">
            We process your data to create your account, deliver courses, issue
            certificates, take payment, and communicate with you about the
            service. We capture your consent at signup and record when it was
            given.
          </Block>
          <Block title="Your rights as a Data Principal">
            You can access and correct your information, export a copy of your
            data, and request deletion of your account — from your account page.
            You may also raise a grievance by contacting us.
          </Block>
          <Block title="Security">
            We protect your data with hashed passwords, encrypted transport
            (HTTPS), least-privilege access controls, and audit logging of
            sensitive actions.
          </Block>
          <Block title="Retention">
            We keep your data for as long as your account is active, and delete
            or anonymise it on a verified deletion request, subject to any legal
            retention obligations.
          </Block>
          <Block title="Contact">
            Questions about this notice or your data? Use the contact page.
          </Block>
        </div>

        <p className="text-muted-foreground mt-8 text-xs">
          This notice is provided for transparency about our own data practices
          and is not legal advice.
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
