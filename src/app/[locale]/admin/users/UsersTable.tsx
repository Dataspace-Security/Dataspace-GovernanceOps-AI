"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { csrfHeaders } from "@/lib/csrf";

type Row = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  orgName: string | null;
};

export function UsersTable({
  users,
  canSetSuper,
}: {
  users: Row[];
  canSetSuper: boolean;
}) {
  const roles = canSetSuper
    ? ["MEMBER", "ADMIN", "CONSULTANT", "SUPER_ADMIN"]
    : ["MEMBER", "ADMIN"];
  const [pending, setPending] = useState<string | null>(null);

  async function changeRole(userId: string, role: string) {
    setPending(userId);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ userId, role }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error ?? "Could not update role");
        return;
      }
      toast.success("Role updated");
    } catch (err) {
      console.error(err);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="rounded-card overflow-x-auto border">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left">
          <tr>
            <th className="px-4 py-2">Name</th>
            <th className="px-4 py-2">Email</th>
            <th className="px-4 py-2">Organisation</th>
            <th className="px-4 py-2">Role</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-t">
              <td className="px-4 py-2">{u.name ?? "—"}</td>
              <td className="px-4 py-2">{u.email}</td>
              <td className="px-4 py-2">{u.orgName ?? "—"}</td>
              <td className="px-4 py-2">
                <select
                  defaultValue={u.role}
                  disabled={pending === u.id}
                  onChange={(e) => changeRole(u.id, e.target.value)}
                  className="bg-background rounded-md border px-2 py-1 text-sm"
                >
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {r.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
