import { z } from "zod";
import { getAdminReturnPath } from "@/utils/admin-return";
import { buildQueryString } from "@/utils/url";

export function readAdminUserContext(query: { user_id?: unknown; userListReturnTo?: unknown }) {
  if (query.user_id === undefined) return {};
  const user = z.uuid().safeParse(query.user_id);
  if (!user.success) return null;

  const list = getAdminReturnPath(query.userListReturnTo, "/admin/users");
  const userListReturnTo = list === "/admin/users" ? undefined : list;
  const tail = buildQueryString({ returnTo: userListReturnTo });
  return {
    user_id: user.data,
    userListReturnTo,
    userHref: `/admin/users/${user.data}${tail ? `?${tail}` : ""}`,
  };
}
