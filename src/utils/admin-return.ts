import { getSafeReturnPath } from "@/utils/redirect";
import { buildQueryString, type QueryValue } from "@/utils/url";

export type AdminListPath =
  | "/admin/board-games"
  | "/admin/board-games/borrowings"
  | "/admin/announcements"
  | "/admin/events"
  | "/admin/users";

/** Only the exact owning list is a valid destination, never another workflow. */
export function getAdminReturnPath(value: unknown, listPath: AdminListPath): string {
  if (typeof value !== "string") return listPath;
  const safe = getSafeReturnPath(value, listPath);
  if (/[\\\u0000-\u0020\u007f]/.test(safe)) return listPath;
  const path = safe.split(/[?#]/, 1)[0];
  if (path !== listPath || safe.includes("#")) return listPath;
  try {
    decodeURI(safe);
  } catch {
    return listPath;
  }
  const keys = [...new URLSearchParams(safe.slice(path.length)).keys()];
  if (keys.includes("returnTo") || new Set(keys).size !== keys.length) return listPath;
  return safe;
}

export function buildAdminListHref(listPath: AdminListPath, query: Record<string, QueryValue>): string {
  const search = buildQueryString(query);
  return search ? `${listPath}?${search}` : listPath;
}

export function buildAdminReturnHref(workflowPath: string, returnTo: string, listPath: AdminListPath): string {
  const target = getAdminReturnPath(returnTo, listPath);
  return target === listPath && listPath !== "/admin/board-games/borrowings"
    ? workflowPath
    : `${workflowPath}?${new URLSearchParams({ returnTo: target })}`;
}
