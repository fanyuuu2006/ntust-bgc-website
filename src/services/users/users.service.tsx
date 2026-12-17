import "server-only";
import { userProfilesRepository } from "@/repositories/user-profiles.repository";
import {
  createUserProfileSchema,
  updateSelfProfileSchema,
  updateUserAccountSchema,
  updateUserProfileSchema,
  adminUserPickerSearchSchema,
  updatePublicRankingPreferenceSchema,
  updateProfileVisibilitySchema,
} from "./users.schema";
import type { AdminUserPickerItem } from "./users.types";
import type { User, UserProfile } from "@/types/database";
import {
  UserProfileAlreadyExistsError,
  UserProfileNotFoundError,
} from "./users.errors";
import {
  usersRepository,
  type UserEmailVerificationFilter,
} from "@/repositories/users.repository";
import { officerPositionsService } from "@/services/officer-positions/officer-positions.service";
import { membershipService } from "@/services/memberships/memberships.service";
import { boardGamesService } from "@/services/board-games/board-games.service";
import { eventsService } from "@/services/events/events.service";
import { getCurrentAcademicYear } from "@/services/academic-years/current-academic-year";
import { getLatestVerificationForAdmin } from "@/services/email-verification/email-verification-operations.service";

const ADMIN_USER_PICKER_LIMIT = 20;

export const usersService = {
  updateProfileVisibility: async (userId: string, input: unknown) => {
    const { visibility } = updateProfileVisibilitySchema.parse(input);
    const updated = await usersRepository.updateProfileVisibility(userId, visibility);
    if (!updated) throw new UserProfileNotFoundError();
    return { visibility: updated.profile_visibility };
  },
  updatePublicRankingPreference: async (userId: string, input: unknown) => {
    const { optedIn } = updatePublicRankingPreferenceSchema.parse(input);
    const updated = await usersRepository.updatePublicRankingPreference(userId, optedIn);
    if (!updated) throw new UserProfileNotFoundError();
    return { optedIn: updated.review_contributor_ranking_opt_in };
  },
  searchForAdminPicker: async (
    input: unknown,
  ): Promise<AdminUserPickerItem[]> => {
    const { search } = adminUserPickerSearchSchema.parse(input);
    const result = await usersService.listForAdmin({
      page: 1,
      pageSize: ADMIN_USER_PICKER_LIMIT,
      search,
      orderBy: "name",
      orderDirection: "asc",
    });

    return result.data.filter((user) => !user.closed_at).map((user) => ({
      id: user.id,
      username: user.name,
      email: user.email,
      realName: user.profile?.real_name ?? null,
      studentId: user.profile?.student_id ?? null,
    }));
  },

  listForAdmin: async (
    options: {
      page?: number;
      pageSize?: number;
      maxPageSize?: number;
      search?: string;
      emailVerification?: UserEmailVerificationFilter;
      orderBy?: "name" | "email" | "created_at" | "updated_at";
      orderDirection?: "asc" | "desc";
    } = {},
    requireCompleteSearch = false,
  ) => {
    const keyword = options.search?.trim();
    const matchedUserIds = keyword
      ? [...new Set((await Promise.all([
          usersRepository.findIdsBySearch(keyword, requireCompleteSearch),
          userProfilesRepository.findUserIdsBySearch(keyword, requireCompleteSearch),
        ])).flat())]
      : undefined;
    const result = await usersRepository.findMany({
      ...options,
      ...(keyword ? { userIds: matchedUserIds } : {}),
    });
    const userIds = result.data.map((user) => user.id);
    const profiles = await userProfilesRepository.findManyByUserIds(userIds);
    const profilesByUserId = new Map(profiles.map((profile) => [profile.user_id, profile]));
    return {
      ...result,
      data: result.data.map((user) => ({
        ...user,
        profile: profilesByUserId.get(user.id) ?? null,
      })),
    };
  },

  getUserForAdmin: async (userId: string, pages: { membershipPage: number; officerPage: number; attendancePage: number }) => {
    const user = await usersRepository.findAdminDetailById(userId);
    if (!user) return null;
    const [profile, memberships, officerPositions, currentMembership, currentPositions, academicYear, activity, attendances, verification] = await Promise.all([
      user.closed_at ? null : userProfilesRepository.findByUserId(userId),
      membershipService.getMembershipsByUserId(userId, { page: pages.membershipPage, pageSize: 3 }),
      officerPositionsService.getPositionsByUserId(userId, { page: pages.officerPage, pageSize: 3 }),
      user.closed_at ? null : membershipService.getCurrentMembershipByUserId(userId),
      user.closed_at ? [] : officerPositionsService.getCurrentPositionsByUserId(userId),
      user.closed_at ? null : getCurrentAcademicYear(),
      boardGamesService.getUserBorrowingSummaryForAdmin(userId),
      eventsService.getAttendancesByUserId(userId, { page: pages.attendancePage, pageSize: 3 }),
      user.closed_at || user.email_verified_at ? null : getLatestVerificationForAdmin(userId),
    ]);
    return {
      ...user, profile, memberships, officerPositions, currentMembership, currentPositions, academicYear,
      activity, attendances, verification,
    };
  },

  getProfile: async (userId: string): Promise<UserProfile | null> => {
    return userProfilesRepository.findByUserId(userId);
  },

  /**
   * 建立使用者個人資料。
   *
   * 不先查詢是否已存在再新增，避免 TOCTOU race condition，
   * 直接交由資料庫 unique constraint（user_id）把關，
   * 再由這裡把 unique violation 翻譯成可讀的 domain error。
   *
   * @throws {UserProfileAlreadyExistsError} 當該 userId 已存在個人資料時
   */
  createProfile: async (userId: string, payload: unknown) => {
    const data = createUserProfileSchema.parse(payload);

    try {
      return await userProfilesRepository.create(userId, data);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new UserProfileAlreadyExistsError();
      }
      throw error;
    }
  },

  /**
   * 更新使用者個人資料（部分欄位）。
   * @throws {UserProfileNotFoundError} 當該 userId 沒有對應的個人資料時
   */
  updateProfile: async (
    userId: string,
    payload: unknown,
  ): Promise<UserProfile> => {
    const data = updateUserProfileSchema.parse(payload);

    const updated = await userProfilesRepository.updateByUserId(userId, data);

    if (!updated) {
      throw new UserProfileNotFoundError();
    }

    return updated;
  },

  updateSelfProfile: async (
    userId: string,
    payload: unknown,
  ): Promise<UserProfile> => {
    const data = updateSelfProfileSchema.parse(payload);

    const updated = await userProfilesRepository.updateByUserId(userId, data);

    if (!updated) {
      throw new UserProfileNotFoundError();
    }

    return updated;
  },

  updateProfileForAdmin: async (
    userId: string,
    payload: unknown,
  ): Promise<UserProfile> => {
    const data = updateUserProfileSchema.parse(payload);
    const user = await usersRepository.findById(userId);

    if (!user || user.closed_at) {
      throw new UserProfileNotFoundError();
    }

    const profile = await userProfilesRepository.findByUserId(userId);
    if (!profile) {
      return userProfilesRepository.create(userId, data);
    }

    const updated = await userProfilesRepository.updateByUserId(userId, data);
    if (!updated) {
      throw new UserProfileNotFoundError();
    }

    return updated;
  },
  /**
   * 更新使用者帳號資料（部分欄位）。
   * @throws {UserProfileNotFoundError} 當該 userId 沒有對應的個人資料時
   */
  updateAccount: async (userId: string, payload: unknown): Promise<User> => {
    const data = updateUserAccountSchema.parse(payload);
    // 本人與幹部共用驗證；已註銷帳號不可重新寫入名稱或頭像。
    const user = await usersRepository.findById(userId);
    if (!user || user.closed_at) throw new UserProfileNotFoundError();

    const updated = await usersRepository.updateById(userId, data);

    if (!updated) {
      throw new UserProfileNotFoundError();
    }

    return updated;
  },

  hasRequiredProfileFields: async (userId: string): Promise<boolean> => {
    const profile = await userProfilesRepository.findByUserId(userId);
    if (!profile) {
      return false;
    }

    // 判斷必要欄位是否都有值
    const requiredFields: (keyof UserProfile)[] = ["real_name", "phone"];

    return requiredFields.every((field) => {
      const value = profile[field];
      return value !== null && value !== undefined && value !== "";
    });
  },
};

/**
 * 判斷錯誤是否為 Postgres unique constraint violation（error code 23505）。
 *
 * 注意：repository 層的 throwRepositoryError 可能會把原始 supabase error 包裝過，
 * 這裡同時檢查頂層 `code` 與 `cause.code`，避免因為包裝方式不同而永遠判斷不到。
 * 若確認 throwRepositoryError 不會保留原始 error（也不放進 cause），
 * 建議改成在 repository 層直接偵測 code 並拋出明確的 domain error，
 * 而不是在 service 層猜測包裝後的錯誤形狀。
 */
function isUniqueViolation(error: unknown): boolean {
  const getCode = (value: unknown): string | undefined =>
    typeof value === "object" && value !== null && "code" in value
      ? ((value as { code?: unknown }).code as string | undefined)
      : undefined;

  if (getCode(error) === "23505") {
    return true;
  }

  const cause =
    typeof error === "object" && error !== null && "cause" in error
      ? (error as { cause?: unknown }).cause
      : undefined;

  return getCode(cause) === "23505";
}
