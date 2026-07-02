import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

/**
 * Read-only control detail for the Controls Center drawer. Scoped to the
 * caller's org via the assessment that owns the items — so the drawer can never
 * surface another tenant's (or framework's) control data. Returns the control's
 * requirement, framework mappings, mapped questions (with per-question status)
 * and the evidence attached across those questions.
 */
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user.orgId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const assessmentId = searchParams.get("assessmentId");
  const controlId = searchParams.get("controlId");
  if (!assessmentId || !controlId) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  // Force org scope from the assessment, never from client input.
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: { id: true, orgId: true },
  });
  if (!assessment || assessment.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const control = await prisma.universalControl.findUnique({
    where: { id: controlId },
    select: {
      code: true,
      title: true,
      category: true,
      description: true,
      evidence: true,
      mappings: { select: { framework: { select: { key: true } } } },
    },
  });
  if (!control) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId, universalControlId: controlId, applicable: true },
    orderBy: { order: "asc" },
    select: {
      id: true,
      status: true,
      question: {
        select: { text: true, helpText: true, evidenceRequired: true },
      },
      evidence: {
        orderBy: { uploadedAt: "desc" },
        select: {
          id: true,
          kind: true,
          fileName: true,
          url: true,
          status: true,
          source: true,
          uploadedAt: true,
        },
      },
    },
  });

  return NextResponse.json({
    code: control.code,
    title: control.title,
    category: control.category,
    description: control.description,
    evidenceHint: control.evidence,
    frameworks: [
      ...new Set(control.mappings.map((m) => m.framework.key)),
    ].sort(),
    // Questions carry their own evidence so the drawer can answer + attach
    // per question (the per-control answering surface for the Controls page).
    questions: items.map((i) => ({
      id: i.id,
      text: i.question.text,
      helpText: i.question.helpText,
      evidenceRequired: i.question.evidenceRequired,
      status: i.status,
      evidence: i.evidence.map((e) => ({
        id: e.id,
        kind: e.kind,
        label: e.fileName ?? e.url ?? "Evidence",
        url: e.url,
        status: e.status,
        source: e.source,
        uploadedAt: e.uploadedAt.toISOString().slice(0, 10),
      })),
    })),
  });
}
