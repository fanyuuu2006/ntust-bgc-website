import "server-only";
import { getCurrentAcademicYear } from "@/services/academic-years/current-academic-year";

import { REGISTER_KEY_SECRET } from "@/libs/env";
import { academicYearsRepository } from "@/repositories/academic-years.repository";
import {
  membershipRegisterKeysRepository,
  type FindManyRegisterKeysOptions,
} from "@/repositories/membership-register-keys.repository";
import {
  membershipsRepository,
  type FindManyAdminMembershipsOptions,
  type FindManyMembershipsOptions,
} from "@/repositories/memberships.repository";
import { buildPaginationResult } from "@/repositories/shared/pagination";
import { userProfilesRepository } from "@/repositories/user-profiles.repository";
import { usersRepository } from "@/repositories/users.repository";
import type { Membership } from "@/types/database";
import { matchesMembershipRecordSearch } from "@/utils/membership";
import {
  activateMembershipSchema,
  bulkRevokeMembershipRegisterKeysSchema,
  bulkUpdateMembershipStatusSchema,
  generateMembershipRegisterKeysSchema,
  createAdminMembershipSchema,
  updateAdminMembershipSchema,
  listAdminMembershipsQuerySchema,
  listMemberMembershipRecordsQuerySchema,
  listMembershipRegisterKeysQuerySchema,
} from "./memberships.schema";
import {
  AcademicYearNotFoundError,
  MembershipRegisterKeyInactiveError,
  MembershipRegisterKeyNotCurrentYearError,
  MembershipRegisterKeyNotFoundError,
  MembershipRegisterKeyCannotBeRevokedError,
  MembershipRegisterKeysBatchConflictError,
  MembershipAlreadyExistsForAcademicYearError,
  MembershipBatchConflictError,
  MembershipNotFoundError,
  MembershipStatusTransitionError,
  MembershipUserNotFoundError,
  RegisterKeySecretNotConfiguredError,
  UserAlreadyCurrentMemberError,
} from "./memberships.errors";
import { canTransitionMembershipStatus } from "@/utils/membership-status";
import type {
  AdminMembership,
  MembershipRegisterKeyWithAcademicYear,
  MembershipWithAcademicYear,
  UserMembershipEligibility,
} from "./memberships.types";
import { isCurrentActiveMembership } from "./memberships.types";

async function attachAcademicYears(
  memberships: Membership[],
): Promise<MembershipWithAcademicYear[]> {
  const academicYearIds = [
    ...new Set(memberships.map((membership) => membership.academic_year_id)),
  ];
  const academicYears =
    await academicYearsRepository.findManyByIds(academicYearIds);
  const academicYearsById = new Map(
    academicYears.map((year) => [year.id, year]),
  );

  return memberships.map((membership) => ({
    ...membership,
    academic_year: academicYearsById.get(membership.academic_year_id) ?? null,
  }));
}

async function findAllMembershipsByUserId(
  userId: string,
  options: Pick<FindManyMembershipsOptions, "type" | "status">,
) {
  const pageSize = 100;
  const firstPage = await membershipsRepository.findManyByUserId(userId, {
    ...options,
    page: 1,
    pageSize,
  });
  const remainingPages = Array.from(
    { length: Math.max(0, firstPage.totalPages - 1) },
    (_, index) =>
      membershipsRepository.findManyByUserId(userId, {
        ...options,
        page: index + 2,
        pageSize,
      }),
  );
  const remainingResults = await Promise.all(remainingPages);

  return [
    ...firstPage.data,
    ...remainingResults.flatMap((result) => result.data),
  ];
}

function compareMembershipRecords(
  left: MembershipWithAcademicYear,
  right: MembershipWithAcademicYear,
  orderDirection: "asc" | "desc",
) {
  const leftStart = left.academic_year?.start_date ?? "";
  const rightStart = right.academic_year?.start_date ?? "";
  const academicYearOrder = leftStart.localeCompare(rightStart);

  if (academicYearOrder !== 0) {
    return orderDirection === "asc" ? academicYearOrder : -academicYearOrder;
  }

  return new Date(right.joined_at ?? right.created_at).getTime()
    - new Date(left.joined_at ?? left.created_at).getTime();
}

async function attachAdminMembershipDetails(
  memberships: Membership[],
): Promise<AdminMembership[]> {
  const userIds = memberships
    .map((membership) => membership.user_id)
    .filter((userId): userId is string => Boolean(userId));
  const academicYearIds = [
    ...new Set(memberships.map((membership) => membership.academic_year_id)),
  ];
  const [users, profiles, academicYears] = await Promise.all([
    usersRepository.findManyByIds(userIds),
    userProfilesRepository.findManyByUserIds(userIds),
    academicYearsRepository.findManyByIds(academicYearIds),
  ]);
  const usersById = new Map(users.map((user) => [user.id, user]));
  const profilesByUserId = new Map(
    profiles.map((profile) => [profile.user_id, profile]),
  );
  const academicYearsById = new Map(
    academicYears.map((year) => [year.id, year]),
  );

  return memberships.flatMap((membership) => {
    const user = membership.user_id
      ? usersById.get(membership.user_id)
      : undefined;
    if (!user) return [];
    return [{
      ...membership,
      user,
      user_profile: profilesByUserId.get(user.id) ?? null,
      academic_year: academicYearsById.get(membership.academic_year_id) ?? null,
    }];
  });
}

async function findMatchedUserIds(search?: string, requireCompleteSearch = false): Promise<string[] | undefined> {
  if (!search) return undefined;
  return [
    ...new Set(
      (
        await Promise.all([
          usersRepository.findIdsBySearch(search, requireCompleteSearch),
          userProfilesRepository.findUserIdsBySearch(search, requireCompleteSearch),
        ])
      ).flat(),
    ),
  ];
}

export const membershipService = {
  createForAdmin: async (input: unknown) => {
    const data = createAdminMembershipSchema.parse(input);
    const [user, year] = await Promise.all([
      usersRepository.findById(data.user_id),
      academicYearsRepository.findById(data.academic_year_id),
    ]);
    if (!user) throw new MembershipUserNotFoundError();
    if (!year) throw new AcademicYearNotFoundError();
    try {
      return await membershipsRepository.createForAdmin(data);
    } catch (error) {
      if (isMembershipOpenConflict(error)) {
        throw new MembershipAlreadyExistsForAcademicYearError();
      }
      throw error;
    }
  },

  updateForAdmin: async (id: string, input: unknown) => {
    const current = await membershipsRepository.findById(id);
    if (!current) throw new MembershipNotFoundError();
    const data = updateAdminMembershipSchema.parse(input);
    if (!canTransitionMembershipStatus(current.status, data.status)) throw new MembershipStatusTransitionError();
    let updated: Membership | null;
    try {
      updated = await membershipsRepository.updateForAdmin(id, data);
    } catch (error) {
      if (isMembershipOpenConflict(error)) {
        throw new MembershipAlreadyExistsForAcademicYearError();
      }
      throw error;
    }
    if (!updated) throw new MembershipNotFoundError();
    return updated;
  },
  bulkUpdateStatusForAdmin: async (input: unknown) => {
    const data = bulkUpdateMembershipStatusSchema.parse(input);
    if (
      data.records.some((record) =>
        !canTransitionMembershipStatus(record.expected_status, data.status),
      )
    ) {
      throw new MembershipStatusTransitionError();
    }

    const result = await membershipsRepository.updateManyStatusForAdmin(
      data.records.map((record) => ({
        id: record.id,
        status: record.expected_status,
        academic_year_id: record.expected_academic_year_id,
        updated_at: record.expected_updated_at,
      })),
      data.status,
    );
    if (result.outcome === "conflict") {
      throw new MembershipBatchConflictError();
    }
    return { updatedCount: result.updatedCount };
  },
  listAcademicYears: async () => {
    return academicYearsRepository.findMany();
  },

  getCurrentMembershipByUserId: async (
    userId: string,
  ): Promise<MembershipWithAcademicYear | null> => {
    const [currentYear, activeMemberships] = await Promise.all([
      getCurrentAcademicYear(),
      membershipsRepository.findManyActiveByUserIds([userId]),
    ]);
    const membership = activeMemberships.find((item) =>
      isCurrentActiveMembership(item, currentYear?.id),
    );

    if (!membership) return null;

    const academicYear =
      membership.academic_year_id === currentYear?.id
        ? currentYear
        : await academicYearsRepository.findById(membership.academic_year_id);

    return { ...membership, academic_year: academicYear };
  },

  getMembershipsByUserId: async (
    userId: string,
    options: FindManyMembershipsOptions = {},
  ): Promise<
    ReturnType<typeof buildPaginationResult<MembershipWithAcademicYear>>
  > => {
    const result = await membershipsRepository.findManyByUserId(userId, {
      orderBy: "joined_at",
      orderDirection: "desc",
      ...options,
    });
    const data = await attachAcademicYears(result.data);

    return { ...result, data };
  },

  getMembershipByUserIdAndAcademicYearId: async (
    userId: string,
    academicYearId: string,
  ): Promise<MembershipWithAcademicYear | null> => {
    const membership = await membershipsRepository.findByUserIdAndAcademicYearId(
      userId,
      academicYearId,
    );

    if (!membership) return null;

    const academicYear = await academicYearsRepository.findById(academicYearId);
    return { ...membership, academic_year: academicYear };
  },

  /** 使用 Server 已取得的年度，不為摘要卡片重新依 ID 查詢相同資料。 */
  getMembershipByUserIdAndAcademicYear: async (
    userId: string,
    academicYear: NonNullable<Awaited<ReturnType<typeof getCurrentAcademicYear>>>,
  ): Promise<MembershipWithAcademicYear | null> => {
    const membership = await membershipsRepository.findByUserIdAndAcademicYearId(userId, academicYear.id);
    return membership ? { ...membership, academic_year: academicYear } : null;
  },

  listMembershipRecordsByUserId: async (userId: string, input: unknown) => {
    const query = listMemberMembershipRecordsQuerySchema.parse(input);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const orderDirection = query.orderDirection ?? "desc";
    const memberships = await findAllMembershipsByUserId(userId, {
      type: query.type,
      status: query.status,
    });
    const records = (await attachAcademicYears(memberships))
      .filter((membership) => matchesMembershipRecordSearch(membership, query.search))
      .sort((left, right) => compareMembershipRecords(left, right, orderDirection));
    const start = (page - 1) * pageSize;

    return buildPaginationResult(
      records.slice(start, start + pageSize),
      records.length,
      page,
      pageSize,
    );
  },

  listAdminMemberships: async (
    input: unknown,
    requireCompleteSearch = false,
  ): Promise<ReturnType<typeof buildPaginationResult<AdminMembership>>> => {
    const query = listAdminMembershipsQuerySchema.parse(input);
    const maxPageSize = typeof input === "object" && input !== null && "maxPageSize" in input
      ? Number(input.maxPageSize)
      : undefined;
    const matchedUserIds = await findMatchedUserIds(query.search, requireCompleteSearch);

    const options: FindManyAdminMembershipsOptions = {
      page: query.page,
      pageSize: query.pageSize,
      maxPageSize,
      academicYearId: query.academic_year_id,
      userIds: query.user_id
        ? [query.user_id].filter((id) => matchedUserIds?.includes(id) ?? true)
        : matchedUserIds,
      status: query.status,
      orderBy: query.orderBy,
      orderDirection: query.orderDirection,
    };
    const result = await membershipsRepository.findManyForAdmin(options);
    const data = await attachAdminMembershipDetails(result.data);

    return { ...result, data };
  },

  getUserMembershipEligibility: async (
    userIds: string[],
  ): Promise<Record<string, UserMembershipEligibility>> => {
    const [currentYear, activeMemberships] = await Promise.all([
      getCurrentAcademicYear(),
      membershipsRepository.findManyActiveByUserIds(userIds),
    ]);
    const eligibilityByUserId: Record<string, UserMembershipEligibility> = {};

    for (const userId of userIds) {
      eligibilityByUserId[userId] = { hasCurrentMembership: false };
    }

    for (const membership of activeMemberships) {
      if (!membership.user_id || !eligibilityByUserId[membership.user_id]) {
        continue;
      }

      if (isCurrentActiveMembership(membership, currentYear?.id)) {
        eligibilityByUserId[membership.user_id].hasCurrentMembership = true;
      }
    }

    return eligibilityByUserId;
  },

  deleteForAdmin: async (id: string) => {
    const membership = await membershipsRepository.findById(id);
    if (!membership) throw new MembershipNotFoundError();
    await membershipsRepository.deleteById(id);
  },

  listRegisterKeys: async (
    input: unknown,
  ): Promise<
    ReturnType<
      typeof buildPaginationResult<MembershipRegisterKeyWithAcademicYear>
    >
  > => {
    const query = listMembershipRegisterKeysQuerySchema.parse(input);
    const options: FindManyRegisterKeysOptions = {
      page: query.page,
      pageSize: query.pageSize,
      academicYearId: query.academic_year_id,
      search: query.search,
      status: query.status,
      orderBy: query.orderBy,
      orderDirection: query.orderDirection,
    };
    const result = await membershipRegisterKeysRepository.findMany(options);
    const academicYearIds = [
      ...new Set(result.data.map((registerKey) => registerKey.academic_year_id)),
    ];
    const createdByUserIds = [
      ...new Set(
        result.data
          .map((registerKey) => registerKey.created_by_user_id)
          .filter((userId): userId is string => Boolean(userId)),
      ),
    ];
    const claimedRegisterKeyIds = result.data.map(
      (registerKey) => registerKey.id,
    );

    const [academicYears, createdByUsers, claimedMemberships] =
      await Promise.all([
        academicYearsRepository.findManyByIds(academicYearIds),
        usersRepository.findManyByIds(createdByUserIds),
        membershipsRepository.findManyByRegisterKeyIds(claimedRegisterKeyIds),
      ]);
    const academicYearsById = new Map(
      academicYears.map((year) => [year.id, year]),
    );
    const createdByUsersById = new Map(
      createdByUsers.map((user) => [user.id, user]),
    );
    const claimedMembershipsByRegisterKeyId = new Map(
      (await attachAcademicYears(
        claimedMemberships.filter((membership) =>
          membership.membership_register_key_id
            ? claimedRegisterKeyIds.includes(membership.membership_register_key_id)
            : false,
        ),
      )).map((membership) => [
        membership.membership_register_key_id,
        membership,
      ]),
    );

    const data = result.data.map((registerKey) => ({
      ...registerKey,
      academic_year:
        academicYearsById.get(registerKey.academic_year_id) ?? null,
      created_by_user: registerKey.created_by_user_id
        ? createdByUsersById.get(registerKey.created_by_user_id) ?? null
        : null,
      claimed_membership:
        claimedMembershipsByRegisterKeyId.get(registerKey.id) ?? null,
    }));

    return { ...result, data };
  },

  generateRegisterKeys: async (
    adminUserId: string,
    input: unknown,
  ): Promise<MembershipRegisterKeyWithAcademicYear[]> => {
    const payload = generateMembershipRegisterKeysSchema.parse(input);
    const academicYear = await academicYearsRepository.findById(
      payload.academic_year_id,
    );

    if (!academicYear) {
      throw new AcademicYearNotFoundError();
    }

    if (!REGISTER_KEY_SECRET || REGISTER_KEY_SECRET.trim().length < 16) {
      throw new RegisterKeySecretNotConfiguredError();
    }

    const registerKeys = await membershipRegisterKeysRepository.generateMany({
      academicYearId: academicYear.id,
      count: payload.count,
      secret: REGISTER_KEY_SECRET.trim(),
      createdByUserId: adminUserId,
    });
    const createdByUser = await usersRepository.findById(adminUserId);

    return registerKeys.map((registerKey) => ({
      ...registerKey,
      academic_year: academicYear,
      created_by_user: createdByUser,
      claimed_membership: null,
    }));
  },

  revokeRegisterKey: async (id: string) => {
    const revoked = await membershipRegisterKeysRepository.revokeAvailableById(id);
    if (!revoked) throw new MembershipRegisterKeyCannotBeRevokedError();
    return revoked;
  },

  bulkRevokeRegisterKeys: async (input: unknown) => {
    const payload = bulkRevokeMembershipRegisterKeysSchema.parse(input);
    const result = await membershipRegisterKeysRepository.revokeAvailableByIds(
      payload.ids,
    );
    if (result.outcome === "conflict") {
      throw new MembershipRegisterKeysBatchConflictError();
    }
    return { revokedCount: result.revokedCount };
  },

  activateByRegisterKey: async (
    userId: string,
    input: unknown,
  ): Promise<MembershipWithAcademicYear> => {
    const payload = activateMembershipSchema.parse(input);
    const claimResult = await membershipRegisterKeysRepository.claimByRegisterKey(
      payload.register_key,
      userId,
    );

    switch (claimResult.result) {
      case "claimed": {
        const academicYear = await academicYearsRepository.findById(
          claimResult.membership.academic_year_id,
        );

        return {
          ...claimResult.membership,
          academic_year: academicYear,
        };
      }
      case "not_found":
        throw new MembershipRegisterKeyNotFoundError();
      case "not_current_year":
        throw new MembershipRegisterKeyNotCurrentYearError();
      case "unavailable":
        throw new MembershipRegisterKeyInactiveError();
      case "already_current_member":
        throw new UserAlreadyCurrentMemberError();
    }
  },

  isCurrentActiveMember: async (userId: string): Promise<boolean> =>
    (await membershipService.getCurrentMembershipByUserId(userId)) !== null,

  getJoinedYear: async (userId: string): Promise<string | null> => {
    const memberships = await membershipsRepository.findManyByUserId(userId, {
      orderDirection: "asc",
      pageSize: 1,
    });

    if (memberships.data.length === 0) {
      return null;
    }

    const joinedMembership = memberships.data[0];
    const academicYear = await academicYearsRepository.findById(
      joinedMembership.academic_year_id,
    );

    return academicYear?.year ?? null;
  },
};

function isMembershipOpenConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const cause = "cause" in error ? error.cause : error;
  return (
    Boolean(cause) &&
    typeof cause === "object" &&
    (cause as { code?: unknown }).code === "23505" &&
    (cause as { constraint?: unknown }).constraint ===
      "memberships_one_open_per_user_year_idx"
  );
}
