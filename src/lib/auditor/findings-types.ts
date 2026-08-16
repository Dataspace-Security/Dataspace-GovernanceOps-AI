/**
 * Client-safe types and constants for audit findings. Imported by both server
 * (server component / API routes) and client (AuditorFindings.tsx) code.
 *
 * IMPORTANT: do NOT import `@/lib/prisma` or any server-only module from here.
 * Anything in this file ships to the browser bundle.
 */

export const FINDING_SEVERITIES = ["low", "medium", "high"] as const;
export type FindingSeverity = (typeof FINDING_SEVERITIES)[number];

export const FINDING_STATUSES = ["open", "acknowledged", "resolved"] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];

export type AuditFindingView = {
  id: string;
  framework: string;
  controlCode: string | null;
  severity: string;
  status: string;
  title: string;
  detail: string;
  authorName: string;
  authorId: string;
  mine: boolean;
  createdAt: Date;
  updatedAt: Date;
};
