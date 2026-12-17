import "server-only";
import { readCountedRange } from "@/repositories/shared/postgrest";
import type { User } from "@/types/database";
import { throwRepositoryError } from "./shared/errors";
import { supabase } from "@/libs/supabase/server";
import {
  buildPaginationResult,
  normalizePaginationOptions,
} from "./shared/pagination";
import { assertCompleteSearch, buildIlikeSearch } from "./shared/search";
import { OrderOptions, PaginationQuery } from "./shared/types";

export type UserEmailVerificationFilter = "verified" | "unverified";

type CreateUserInput = Pick<User, "email" | "name">;
type UpdateUserInput = Partial<Pick<User, "name" | "avatar" | "review_contributor_ranking_opt_in" | "profile_visibility">>;

export type AdminUserIdentityRow = Pick<
  User,
  "id" | "name" | "email" | "avatar" | "closed_at"
>;

type FindManyUsersOptions = PaginationQuery &
  OrderOptions<"name" | "email" | "created_at" | "updated_at"> & {
    search?: string;
    userIds?: string[];
    emailVerification?: UserEmailVerificationFilter;
  };

export const usersRepository = {
  findIdsBySearch: async (search: string, requireComplete = false): Promise<string[]> => {
    const keyword = search.trim();
    if (!keyword) return [];

    const { data, count, error } = await supabase
      .from("users")
      .select("id", requireComplete ? { count: "exact" } : undefined)
      .or(buildIlikeSearch(["name", "email"], keyword));

    if (error) throwRepositoryError("依關鍵字取得用戶 ID 失敗", error);
    if (requireComplete) assertCompleteSearch(count, data?.length ?? 0);
    return (data ?? []).map((user) => user.id);
  },

  findMany: async (options: FindManyUsersOptions = {}) => {
    const { page, pageSize, from, to } = normalizePaginationOptions({
      page: options.page,
      pageSize: options.pageSize,
      maxPageSize: options.maxPageSize,
    });
    const orderBy = options.orderBy ?? "created_at";
    const orderDirection = options.orderDirection ?? "desc";

    if (options.userIds && options.userIds.length === 0) {
      return buildPaginationResult<User>([], 0, page, pageSize);
    }

    let query = supabase.from("users").select("*", { count: "exact" });

    if (options.userIds) {
      query = query.in("id", options.userIds);
    } else {
      const keyword = options.search?.trim();
      if (keyword) {
        query = query.or(buildIlikeSearch(["name", "email"], keyword));
      }
    }

    if (options.emailVerification === "verified") {
      query = query.not("email_verified_at", "is", null);
    } else if (options.emailVerification === "unverified") {
      query = query.is("email_verified_at", null);
    }

    query = query
      .order(orderBy, { ascending: orderDirection === "asc" })
      .order("id", { ascending: true });

    const { data, error, count } = await readCountedRange(query, from, to);
    if (error) throwRepositoryError("取得用戶列表失敗", error);

    return buildPaginationResult<User>(data ?? [], count, page, pageSize);
  },

  findById: async (id: string, purpose: "user-lookup" | "user-session" | "admin-guard" = "user-lookup"): Promise<User | null> => {
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throwRepositoryError("依 ID 尋找用戶失敗", error, purpose);
    return data;
  },

  findAdminDetailById: async (id: string) => {
    const { data, error } = await supabase
      .from("users")
      .select("id,name,avatar,email,email_verified_at,closed_at,created_at,updated_at")
      .eq("id", id)
      .maybeSingle();
    if (error) throwRepositoryError("取得使用者管理詳情失敗", error);
    return data;
  },

  findByEmail: async (email: string): Promise<User | null> => {
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .maybeSingle();
    if (error) throwRepositoryError("依 email 尋找用戶失敗", error);
    return data;
  },

  findManyByIds: async (ids: string[]): Promise<User[]> => {
    if (ids.length === 0) return [];
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .in("id", ids);
    if (error) throwRepositoryError("依 ID 批次尋找用戶失敗", error);
    return data ?? [];
  },

  findAdminIdentitiesByIds: async (
    ids: string[],
  ): Promise<AdminUserIdentityRow[]> => {
    if (ids.length === 0) return [];
    const { data, error } = await supabase
      .from("users")
      .select("id,name,email,avatar,closed_at")
      .in("id", ids);
    if (error) throwRepositoryError("依 ID 批次取得管理端使用者識別失敗", error);
    return data ?? [];
  },

  existsByEmail: async (
    email: string,
    excludeId?: string,
  ): Promise<boolean> => {
    let query = supabase
      .from("users")
      .select("id", { count: "exact", head: true })
      .eq("email", email);
    if (excludeId) query = query.neq("id", excludeId);

    const { count, error } = await query;
    if (error) throwRepositoryError("檢查 email 是否存在失敗", error);
    return (count ?? 0) > 0;
  },

  create: async (payload: CreateUserInput): Promise<User> => {
    const { data, error } = await supabase
      .from("users")
      .insert(payload)
      .select()
      .single();
    if (error) throwRepositoryError("建立用戶失敗", error);
    return data;
  },

  createMany: async (payload: CreateUserInput[]): Promise<User[]> => {
    if (payload.length === 0) return [];
    const { data, error } = await supabase
      .from("users")
      .insert(payload)
      .select();
    if (error) throwRepositoryError("批次建立用戶失敗", error);
    return data ?? [];
  },

  updateById: async (
    id: string,
    payload: UpdateUserInput,
  ): Promise<User | null> => {
    if (Object.keys(payload).length === 0) {
      return usersRepository.findById(id);
    }

    const { data, error } = await supabase
      .from("users")
      .update(payload)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throwRepositoryError("更新用戶失敗", error);
    return data;
  },

  updatePublicRankingPreference: async (
    id: string,
    optedIn: boolean,
  ): Promise<Pick<User, "id" | "review_contributor_ranking_opt_in"> | null> => {
    const { data, error } = await supabase
      .from("users")
      .update({ review_contributor_ranking_opt_in: optedIn })
      .eq("id", id)
      .is("closed_at", null)
      .select("id,review_contributor_ranking_opt_in")
      .maybeSingle();
    if (error) throwRepositoryError("更新公開個人排行榜偏好失敗", error);
    return data;
  },

  updateProfileVisibility: async (
    id: string,
    visibility: User["profile_visibility"],
  ): Promise<Pick<User, "id" | "profile_visibility"> | null> => {
    const { data, error } = await supabase
      .from("users")
      .update({ profile_visibility: visibility })
      .eq("id", id)
      .is("closed_at", null)
      .select("id,profile_visibility")
      .maybeSingle();
    if (error) throwRepositoryError("更新個人檔案可見性失敗", error);
    return data;
  },

  compareAndSwapAvatar: async (
    id: string,
    expectedAvatar: string | null,
    avatar: string | null,
  ): Promise<Pick<User, "id" | "avatar" | "closed_at"> | null> => {
    let query = supabase
      .from("users")
      .update({ avatar })
      .eq("id", id)
      .is("closed_at", null);
    query = expectedAvatar === null
      ? query.is("avatar", null)
      : query.eq("avatar", expectedAvatar);
    const { data, error } = await query
      .select("id,avatar,closed_at")
      .maybeSingle();
    if (error) throwRepositoryError("條件式更新使用者頭像失敗", error);
    return data;
  },

  deleteById: async (id: string): Promise<void> => {
    const { error } = await supabase.from("users").delete().eq("id", id);
    if (error) throwRepositoryError("刪除用戶失敗", error);
  },
};
