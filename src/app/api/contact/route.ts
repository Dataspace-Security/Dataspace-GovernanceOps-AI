import { NextResponse } from "next/server";
import { z } from "zod";
import { sendEmail, parseFromAddress } from "@/lib/mail";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { escapeHtml } from "@/lib/utils";
import { SUPPORT_EMAIL } from "@/lib/company";

const schema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  company: z.string().max(160).optional(),
  message: z.string().min(1).max(4000),
  type: z
    .enum(["contact", "demo", "sales", "support", "partnership", "framework"])
    .default("contact"),
  // Optional fields from the redesigned contact page / framework library.
  phone: z.string().max(40).optional(),
  teamSize: z.string().max(40).optional(),
  frameworks: z.array(z.string().max(160)).max(10).optional(),
});

const TYPE_LABEL: Record<string, string> = {
  contact: "Contact",
  demo: "Demo request",
  sales: "Sales enquiry",
  support: "Support",
  partnership: "Partnership",
  framework: "Framework request",
};

export async function POST(req: Request) {
  const limit = rateLimit(`contact:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many messages" }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { name, email, company, message, type, phone, teamSize, frameworks } =
    parsed.data;

  // Escape all user input before it lands in the team's HTML inbox (prevents
  // HTML/link injection); strip CR/LF from the subject to block header injection.
  const subjectName = name.replace(/[\r\n]+/g, " ").trim();
  // Email the team (or log in dev). A ContactMessage model can be added later.
  // CONTACT_INBOX wins; otherwise the public support inbox. EMAIL_FROM is a
  // display-name string ("Name <addr>") and is not a valid bare recipient.
  const to = contactInbox();
  try {
    await sendEmail({
      to,
      subject: `[${TYPE_LABEL[type] ?? "Contact"}] from ${subjectName}`,
      html: `<p><strong>Name:</strong> ${escapeHtml(name)}</p>
<p><strong>Email:</strong> ${escapeHtml(email)}</p>
${company ? `<p><strong>Company:</strong> ${escapeHtml(company)}</p>` : ""}
${phone ? `<p><strong>Phone:</strong> ${escapeHtml(phone)}</p>` : ""}
${teamSize ? `<p><strong>Team size:</strong> ${escapeHtml(teamSize)}</p>` : ""}
${frameworks?.length ? `<p><strong>Frameworks:</strong> ${frameworks.map(escapeHtml).join(", ")}</p>` : ""}
<p><strong>Message:</strong></p>
<p>${escapeHtml(message).replace(/\n/g, "<br/>")}</p>`,
    });
  } catch (err) {
    console.error("[CONTACT] email delivery failed", { to, type, err });
    return NextResponse.json(
      {
        error: `We couldn't send your message right now. Please email ${SUPPORT_EMAIL} directly.`,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}

function contactInbox(): string {
  const configured = process.env.CONTACT_INBOX?.trim();
  if (configured) return parseFromAddress(configured).address;
  return SUPPORT_EMAIL;
import { hasPlanFeature } from "@/lib/billing";
}
