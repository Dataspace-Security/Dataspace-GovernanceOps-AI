import { NextResponse } from "next/server";
import { z } from "zod";
import { sendEmail } from "@/lib/mail";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { escapeHtml } from "@/lib/utils";

const schema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  company: z.string().max(160).optional(),
  message: z.string().min(1).max(4000),
  type: z.enum(["contact", "demo"]).default("contact"),
});

export async function POST(req: Request) {
  const limit = rateLimit(`contact:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many messages" }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { name, email, company, message, type } = parsed.data;

  // Escape all user input before it lands in the team's HTML inbox (prevents
  // HTML/link injection); strip CR/LF from the subject to block header injection.
  const subjectName = name.replace(/[\r\n]+/g, " ").trim();
  // Email the team (or log in dev). A ContactMessage model can be added later.
  const to = process.env.CONTACT_INBOX ?? process.env.EMAIL_FROM ?? email;
  await sendEmail({
    to,
    subject: `[${type === "demo" ? "Demo request" : "Contact"}] from ${subjectName}`,
    html: `<p><strong>Name:</strong> ${escapeHtml(name)}</p>
<p><strong>Email:</strong> ${escapeHtml(email)}</p>
${company ? `<p><strong>Company:</strong> ${escapeHtml(company)}</p>` : ""}
<p><strong>Message:</strong></p>
<p>${escapeHtml(message).replace(/\n/g, "<br/>")}</p>`,
  });

  return NextResponse.json({ ok: true });
}
