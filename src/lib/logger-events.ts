import { prisma } from "@/lib/prisma";
import type { Role } from "@prisma/client";

export type LoggerEventType =
  "audit" | "dsr" | "incident" | "dpia" | "consent" | "retention";

export interface LoggerEvent {
  id: string;
  type: LoggerEventType;
  action: string;
  note: string | null;
  actorId: string | null;
  createdAt: Date;
  orgId?: string;
  parentId: string;
}

export interface LoggerEventsFilter {
  orgId?: string;
  type?: LoggerEventType;
  search?: string;
  startTime?: Date;
  endTime?: Date;
  page: number;
  limit: number;
}

const PAGE_SIZE = 50;

export async function queryLoggerEvents(
  filter: LoggerEventsFilter,
): Promise<{ events: LoggerEvent[]; total: number }> {
  const { orgId, type, search, startTime, endTime, page, limit } = filter;

  const allEvents: LoggerEvent[] = [];

  if (!type || type === "audit") {
    const where: Record<string, unknown> = {};
    if (orgId) {
      const users = await prisma.user.findMany({
        where: { orgId },
        select: { id: true },
      });
      const userIds = users.map((u) => u.id);
      if (userIds.length === 0) {
        where.actorId = { in: ["__no_users__"] };
      } else {
        where.actorId = { in: userIds };
      }
    }
    if (startTime)
      where.createdAt = {
        ...(where.createdAt as Record<string, unknown>),
        gte: startTime,
      };
    if (endTime)
      where.createdAt = {
        ...(where.createdAt as Record<string, unknown>),
        lte: endTime,
      };
    if (search) {
      where.OR = [
        { action: { contains: search, mode: "insensitive" } },
        { target: { contains: search, mode: "insensitive" } },
      ];
    }
    const items = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });
    allEvents.push(
      ...items.map((e) => ({
        id: e.id,
        type: "audit" as LoggerEventType,
        action: e.action,
        note: null,
        actorId: e.actorId,
        createdAt: e.createdAt,
        orgId: orgId,
        parentId: e.id,
      })),
    );
  }

  if (!type || type === "dsr") {
    const parentWhere: Record<string, unknown> = {};
    if (orgId) parentWhere.orgId = orgId;
    if (startTime) parentWhere.createdAt = { gte: startTime };
    if (endTime)
      parentWhere.createdAt = {
        ...(parentWhere.createdAt as Record<string, unknown>),
        lte: endTime,
      };

    const parents = await prisma.dsrRequest.findMany({
      where: parentWhere,
      select: { id: true },
    });
    const parentIds = parents.map((p) => p.id);

    if (parentIds.length > 0) {
      const items = await prisma.dsrEvent.findMany({
        where: { requestId: { in: parentIds } },
        orderBy: { createdAt: "desc" },
      });
      allEvents.push(
        ...items.map((e) => ({
          id: e.id,
          type: "dsr" as LoggerEventType,
          action: e.action,
          note: e.note,
          actorId: e.actorId,
          createdAt: e.createdAt,
          orgId,
          parentId: e.requestId,
        })),
      );
    }
  }

  if (!type || type === "incident") {
    const parentWhere: Record<string, unknown> = {};
    if (orgId) parentWhere.orgId = orgId;
    if (startTime) parentWhere.createdAt = { gte: startTime };
    if (endTime)
      parentWhere.createdAt = {
        ...(parentWhere.createdAt as Record<string, unknown>),
        lte: endTime,
      };

    const parents = await prisma.incident.findMany({
      where: parentWhere,
      select: { id: true },
    });
    const parentIds = parents.map((p) => p.id);

    if (parentIds.length > 0) {
      const items = await prisma.incidentEvent.findMany({
        where: { incidentId: { in: parentIds } },
        orderBy: { createdAt: "desc" },
      });
      allEvents.push(
        ...items.map((e) => ({
          id: e.id,
          type: "incident" as LoggerEventType,
          action: e.action,
          note: e.note,
          actorId: e.actorId,
          createdAt: e.createdAt,
          orgId,
          parentId: e.incidentId,
        })),
      );
    }
  }

  if (!type || type === "dpia") {
    const parentWhere: Record<string, unknown> = {};
    if (orgId) parentWhere.orgId = orgId;
    if (startTime) parentWhere.createdAt = { gte: startTime };
    if (endTime)
      parentWhere.createdAt = {
        ...(parentWhere.createdAt as Record<string, unknown>),
        lte: endTime,
      };

    const parents = await prisma.dpia.findMany({
      where: parentWhere,
      select: { id: true },
    });
    const parentIds = parents.map((p) => p.id);

    if (parentIds.length > 0) {
      const items = await prisma.dpiaEvent.findMany({
        where: { dpiaId: { in: parentIds } },
        orderBy: { createdAt: "desc" },
      });
      allEvents.push(
        ...items.map((e) => ({
          id: e.id,
          type: "dpia" as LoggerEventType,
          action: e.action,
          note: e.note,
          actorId: e.actorId,
          createdAt: e.createdAt,
          orgId,
          parentId: e.dpiaId,
        })),
      );
    }
  }

  if (!type || type === "consent") {
    const where: Record<string, unknown> = {};
    if (orgId) where.orgId = orgId;
    if (startTime)
      where.createdAt = {
        ...(where.createdAt as Record<string, unknown>),
        gte: startTime,
      };
    if (endTime)
      where.createdAt = {
        ...(where.createdAt as Record<string, unknown>),
        lte: endTime,
      };
    const items = await prisma.consentManagerEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });
    allEvents.push(
      ...items.map((e) => ({
        id: e.id,
        type: "consent" as LoggerEventType,
        action: e.action,
        note: null,
        actorId: null,
        createdAt: e.createdAt,
        orgId: e.orgId,
        parentId: e.id,
      })),
    );
  }

  if (!type || type === "retention") {
    const where: Record<string, unknown> = {};
    if (orgId) where.orgId = orgId;
    if (startTime)
      where.createdAt = {
        ...(where.createdAt as Record<string, unknown>),
        gte: startTime,
      };
    if (endTime)
      where.createdAt = {
        ...(where.createdAt as Record<string, unknown>),
        lte: endTime,
      };
    const items = await prisma.retentionAction.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });
    allEvents.push(
      ...items.map((e) => ({
        id: e.id,
        type: "retention" as LoggerEventType,
        action: e.action,
        note: e.reason,
        actorId: e.actorId,
        createdAt: e.createdAt,
        orgId: e.orgId,
        parentId: e.id,
      })),
    );
  }

  allEvents.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const total = allEvents.length;
  const offset = (page - 1) * limit;
  const events = allEvents.slice(offset, offset + limit);

  return { events, total };
}
