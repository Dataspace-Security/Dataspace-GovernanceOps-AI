import toast from "react-hot-toast";
import { csrfHeaders } from "@/lib/csrf";

type Entity =
  "course" | "module" | "lesson" | "quiz" | "question" | "scenario" | "term";

async function handle(res: Response, okMsg?: string) {
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    toast.error(d.error ?? "Action failed");
    return null;
  }
  if (okMsg) toast.success(okMsg);
  return res.json().catch(() => ({}));
}

export function contentCreate(
  entity: Entity,
  data: Record<string, unknown>,
  okMsg = "Created",
) {
  return fetch(`/api/admin/content/${entity}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...csrfHeaders() },
    body: JSON.stringify(data),
  }).then((r) => handle(r, okMsg));
}

export function contentUpdate(
  entity: Entity,
  id: string,
  data: Record<string, unknown>,
  okMsg = "Saved",
) {
  return fetch(`/api/admin/content/${entity}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...csrfHeaders() },
    body: JSON.stringify({ id, ...data }),
  }).then((r) => handle(r, okMsg));
}

export function contentDelete(entity: Entity, id: string, okMsg = "Deleted") {
  return fetch(`/api/admin/content/${entity}?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "include",
    headers: csrfHeaders(),
  }).then((r) => handle(r, okMsg));
}
