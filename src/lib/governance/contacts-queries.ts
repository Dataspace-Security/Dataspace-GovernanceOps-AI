import { prisma } from "@/lib/prisma";
import type { ContactRole } from "./contacts";

export type GovernanceContactRow = {
  role: ContactRole;
  name: string;
  designation: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  escalationEmail: string | null;
  slaDays: number | null;
  published: boolean;
};

export type NomineeRow = {
  id: string;
  principalRef: string;
  principalName: string | null;
  nomineeName: string;
  nomineeEmail: string | null;
  relationship: string | null;
  note: string | null;
  createdAt: string;
};

/** The org's DPO + grievance contact rows (0–2). */
export async function getGovernanceContacts(
  orgId: string,
): Promise<GovernanceContactRow[]> {
  const rows = await prisma.governanceContact.findMany({ where: { orgId } });
  return rows.map((c) => ({
    role: c.role,
    name: c.name,
    designation: c.designation,
    email: c.email,
    phone: c.phone,
    address: c.address,
    escalationEmail: c.escalationEmail,
    slaDays: c.slaDays,
    published: c.published,
  }));
}

/** The org's nominee register (§14), newest first. */
export async function getNominees(orgId: string): Promise<NomineeRow[]> {
  const rows = await prisma.nominee.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((n) => ({
    id: n.id,
    principalRef: n.principalRef,
    principalName: n.principalName,
    nomineeName: n.nomineeName,
    nomineeEmail: n.nomineeEmail,
    relationship: n.relationship,
    note: n.note,
    createdAt: n.createdAt.toISOString().slice(0, 10),
  }));
}
