import { prisma } from "@/lib/prisma";
import {
  trainingCoverage,
  staleAccessCount,
  type PersonnelLike,
} from "./personnel";

/**
 * Personnel read model (Sprint 39). Joins the roster with access counts and
 * training acknowledgements so the console + hub share one shape, and the pure
 * coverage / stale-access logic stays testable.
 */
export type PersonnelView = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  department: string | null;
  status: string;
  startedAt: string;
  offboardedAt: string | null;
  accessCount: number;
  acked: boolean; // acknowledged the current training version
  staleAccess: boolean; // offboarded but still holds access
};

export type CurrentTraining = {
  id: string;
  title: string;
  version: number;
  publishedAt: string;
} | null;

export async function getCurrentTraining(
  orgId: string,
): Promise<CurrentTraining> {
  const v = await prisma.trainingVersion.findFirst({
    where: { orgId },
    orderBy: [{ version: "desc" }, { publishedAt: "desc" }],
    select: { id: true, title: true, version: true, publishedAt: true },
  });
  return v
    ? {
        id: v.id,
        title: v.title,
        version: v.version,
        publishedAt: v.publishedAt.toISOString().slice(0, 10),
      }
    : null;
}

export async function getPersonnel(orgId: string): Promise<PersonnelView[]> {
  const current = await getCurrentTraining(orgId);
  const people = await prisma.personnel.findMany({
    where: { orgId },
    orderBy: [{ status: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { access: true } },
      acks: { select: { trainingVersionId: true } },
    },
  });
  return people.map((p) => {
    const acked = current
      ? p.acks.some((a) => a.trainingVersionId === current.id)
      : false;
    return {
      id: p.id,
      name: p.name,
      email: p.email,
      role: p.role,
      department: p.department,
      status: p.status,
      startedAt: p.startedAt.toISOString().slice(0, 10),
      offboardedAt: p.offboardedAt
        ? p.offboardedAt.toISOString().slice(0, 10)
        : null,
      accessCount: p._count.access,
      acked,
      staleAccess: p.status === "offboarded" && p._count.access > 0,
    };
  });
}

export type PersonnelStats = {
  total: number;
  active: number;
  coverage: number;
  staleAccess: number;
};

export async function getPersonnelStats(
  orgId: string,
): Promise<PersonnelStats> {
  const current = await getCurrentTraining(orgId);
  const people = await getPersonnel(orgId);
  const likes: PersonnelLike[] = people.map((p) => ({
    id: p.id,
    status: p.status,
    accessCount: p.accessCount,
    ackedVersionIds: p.acked && current ? [current.id] : [],
  }));
  return {
    total: people.length,
    active: people.filter((p) => p.status === "active").length,
    coverage: trainingCoverage(likes, current?.id ?? null),
    staleAccess: staleAccessCount(likes),
  };
}
