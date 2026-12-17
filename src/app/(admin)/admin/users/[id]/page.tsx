import { notFound, redirect } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { z } from "zod";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { AttendanceStatusBadge } from "@/components/(admin)/admin/events/AttendanceStatusBadge";
import { HeadingSection, adminPageGutter } from "@/components/(admin)/admin/HeadingSection";
import { MemberStatusBadge, MembershipTypeLabel } from "@/components/(admin)/admin/memberships/MemberStatusBadge";
import { EmailVerificationBadge } from "@/components/(admin)/admin/users/EmailVerificationBadge";
import { UserAccountEditButton } from "@/components/(admin)/admin/users/UserAccountEditButton";
import { UserProfileEditButton } from "@/components/(admin)/admin/users/UserProfileEditButton";
import { Pagination } from "@/components/Pagination/Pagination";
import { UserAvatar } from "@/components/UserAvatar";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DetailField } from "@/components/ui/DetailField";
import { getCurrentUser, isAdminByUserId } from "@/libs/auth";
import { withServerErrorReference } from "@/libs/observability/server-render";
import { readSingleQueryValue } from "@/libs/query-params";
import { usersService } from "@/services/users/users.service";
import { getAdminReturnPath } from "@/utils/admin-return";
import { formatDateTime } from "@/utils/date";
import { parsePage } from "@/utils/pagination";
import { buildQueryString } from "@/utils/url";

const verificationLabels = { active: "有效", expired: "已過期", consumed: "已停用" } as const;
const userList = "/admin/users";

async function AdminUserDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await getCurrentUser();
  if (!viewer) redirect("/login");
  if (!viewer.email_verified_at) redirect("/verify-email/pending");
  if (!(await isAdminByUserId(viewer.id))) redirect("/");

  const [{ id }, search] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const returnTo = getAdminReturnPath(search.returnTo, userList);
  const membershipSelection = readSingleQueryValue(search.membershipPage);
  const officerSelection = readSingleQueryValue(search.officerPage);
  const attendanceSelection = readSingleQueryValue(search.attendancePage);
  const membershipPage = parsePage(membershipSelection);
  const officerPage = parsePage(officerSelection);
  const attendancePage = parsePage(attendanceSelection);
  const user = await usersService.getUserForAdmin(id, { membershipPage, officerPage, attendancePage });
  if (!user) notFound();

  const closed = Boolean(user.closed_at);
  const realName = closed ? null : user.profile?.real_name?.trim() || null;
  const title = closed ? "已註銷使用者" : realName ?? user.name;
  const { currentMembership, currentPositions, activity, attendances, verification } = user;
  const basePath = `${userList}/${user.id}`;
  const historyParams = {
    returnTo: returnTo === userList ? undefined : returnTo,
    membershipPage: membershipSelection ? membershipPage : undefined,
    officerPage: officerSelection ? officerPage : undefined,
    attendancePage: attendanceSelection ? attendancePage : undefined,
  };
  const lastMembershipPage = Math.max(1, user.memberships.totalPages);
  const lastOfficerPage = Math.max(1, user.officerPositions.totalPages);
  const lastAttendancePage = Math.max(1, attendances.totalPages);
  if (membershipPage > lastMembershipPage || officerPage > lastOfficerPage || attendancePage > lastAttendancePage) {
    redirect(`${basePath}?${buildQueryString(historyParams, {
      membershipPage: Math.min(membershipPage, lastMembershipPage),
      officerPage: Math.min(officerPage, lastOfficerPage),
      attendancePage: Math.min(attendancePage, lastAttendancePage),
    })}`);
  }
  const relatedScope = { user_id: user.id, userListReturnTo: historyParams.returnTo };
  const scopeQuery = buildQueryString(relatedScope);
  const borrowingsHref = `/admin/board-games/borrowings?${scopeQuery}`;
  const academicYearLabel = user.academicYear ? `${user.academicYear.year} 學年度` : null;

  return (
    <>
      <HeadingSection
        title={title}
        leading={!closed ? <span aria-hidden="true"><UserAvatar user={{ id: user.id, name: title, avatar: user.avatar }} className="size-11 rounded-full" /></span> : undefined}
        description={!closed ? <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {realName && realName !== user.name ? <span className="min-w-0 wrap-anywhere">{user.name}</span> : null}
          <Badge>帳號使用中</Badge>
        </span> : undefined}
        breadcrumb={<AdminBreadcrumbs items={[
          { href: "/admin", label: "管理總覽" },
          { href: returnTo, label: "使用者管理" },
          { label: "使用者詳情" },
        ]} />}
        actions={
          <ButtonLink href={`/profile/${user.id}`} variant="text">
            {closed ? "查看匿名化公開頁" : "查看公開個人頁"}
          </ButtonLink>
        }
      />

      <div className={`${adminPageGutter} space-y-4 pb-6`}>
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
          <Card role="region" aria-labelledby="user-membership-title" className="p-4 sm:p-5">
            <SectionTitle id="user-membership-title">社員資格</SectionTitle>
            {!closed ? (
              <dl className="mt-3">
                <DetailField label={academicYearLabel ? `${academicYearLabel}的有效資格` : "目前社員資格"}>
                  {currentMembership ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <MembershipTypeLabel type={currentMembership.type} />
                      <MemberStatusBadge status={currentMembership.status} />
                    </span>
                  ) : user.academicYear ? "目前無有效社員資格" : "尚未設定目前學年度"}
                </DetailField>
              </dl>
            ) : null}
            {user.memberships.data.length ? (
              <ul className="mt-3 divide-y divide-(--border-muted) text-sm" aria-label="社員紀錄">
                {user.memberships.data.map((membership) => (
                  <li key={membership.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                    <div>
                      <p className="font-medium">{membership.academic_year ? `${membership.academic_year.year} 學年度` : "學年度未設定"}</p>
                      {membership.joined_at ? <p className="text-xs text-(--text-muted)">加入於 {formatDateTime(membership.joined_at)}</p> : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <MembershipTypeLabel type={membership.type} />
                      <MemberStatusBadge status={membership.status} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-(--text-muted)">尚無社員紀錄</p>}
            <Pagination {...user.memberships} aria-label="社員紀錄分頁" basePath={basePath} query={historyParams} pageKey="membershipPage" showPageSize={false} />
            <ButtonLink href={`/admin/memberships?${scopeQuery}`} variant="text" size="sm" className="min-h-11 px-0">
              查看社員資格管理{user.memberships.total ? `（${user.memberships.total} 筆）` : ""}
            </ButtonLink>
          </Card>

          <Card role="region" aria-labelledby="user-officer-title" className="p-4 sm:p-5">
            <SectionTitle id="user-officer-title">幹部身分</SectionTitle>
            {!closed ? (
              <dl className="mt-3">
                <DetailField label={academicYearLabel ? `${academicYearLabel}的現任職位` : "現任職位"}>
                  {currentPositions.length ? (
                    <ul className="space-y-1">{currentPositions.map((position) => <li key={position.id}>{position.title}</li>)}</ul>
                  ) : user.academicYear ? "無現任職位" : "尚未設定目前學年度"}
                </DetailField>
              </dl>
            ) : null}
            {user.officerPositions.data.length ? (
              <ul className="mt-3 divide-y divide-(--border-muted) text-sm" aria-label="幹部紀錄">
                {user.officerPositions.data.map((position) => (
                  <li key={position.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <p className="min-w-0 wrap-anywhere font-medium">{position.title}</p>
                    {position.academic_year ? (
                      <ButtonLink
                        href={`/admin/officers?${buildQueryString({ ...relatedScope, academicYearId: position.academic_year.id })}`}
                        variant="text"
                        size="sm"
                        className="min-h-11 px-0"
                        aria-label={`查看 ${position.academic_year.year} 學年度的幹部紀錄`}
                      >
                        {position.academic_year.year} 學年度
                      </ButtonLink>
                    ) : <p className="text-xs text-(--text-muted)">學年度未設定</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-(--text-muted)">尚無幹部紀錄</p>}
            <Pagination {...user.officerPositions} aria-label="幹部紀錄分頁" basePath={basePath} query={historyParams} pageKey="officerPage" showPageSize={false} />
            <ButtonLink href={`/admin/officers?${scopeQuery}`} variant="text" size="sm" className="min-h-11 px-0">
              查看幹部管理{user.officerPositions.total ? `（${user.officerPositions.total} 筆）` : ""}
            </ButtonLink>
          </Card>

          <Card role="region" aria-labelledby="user-activity-title" className="p-4 sm:p-5">
            <SectionTitle id="user-activity-title">桌遊借用</SectionTitle>
            <dl className="mt-3">
              <DetailField label="未完成借用">
                {activity.openBorrowings > 0 ? (
                  <ButtonLink href={`${borrowingsHref}&open=true`} variant="text" size="sm" className="min-h-11 px-0">
                    查看未完成借用（{activity.openBorrowings} 筆）
                  </ButtonLink>
                ) : "0 筆"}
              </DetailField>
            </dl>
            {activity.borrowings > 0 ? (
              <ButtonLink href={borrowingsHref} variant="text" size="sm" className="min-h-11 px-0">
                查看借用紀錄（{activity.borrowings} 筆）
              </ButtonLink>
            ) : <p className="mt-2 text-sm text-(--text-muted)">尚無借用紀錄</p>}
          </Card>

          <Card role="region" aria-labelledby="user-attendance-title" className="p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <SectionTitle id="user-attendance-title">活動簽到</SectionTitle>
              {attendances.total ? <span className="text-sm text-(--text-muted)">{attendances.total} 筆</span> : null}
            </div>
            {attendances.data.length ? (
              <ul className="mt-2 divide-y divide-(--border-muted)">
                {attendances.data.map((attendance) => (
                  <li key={attendance.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5">
                    <div className="min-w-0">
                      {attendance.event ? (
                        <>
                          <ButtonLink href={`/admin/events/${attendance.event.id}/attendances?${scopeQuery}`} variant="text" size="sm" className="min-h-11 justify-start px-0 text-left whitespace-normal wrap-anywhere">
                            {attendance.event.name}
                          </ButtonLink>
                          <p className="text-xs text-(--text-muted)">{formatDateTime(attendance.event.start_time)}</p>
                        </>
                      ) : <p className="text-sm text-(--text-muted)">活動資料已無法取得</p>}
                    </div>
                    <AttendanceStatusBadge status={attendance.status} />
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-(--text-muted)">尚無活動簽到紀錄</p>}
            <Pagination {...attendances} aria-label="活動簽到分頁" basePath={basePath} query={historyParams} pageKey="attendancePage" showPageSize={false} />
          </Card>
        </div>
        <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
          <Card role="region" aria-labelledby="user-profile-title" className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <SectionTitle id="user-profile-title">個人資料</SectionTitle>
              {!closed ? <UserProfileEditButton userId={user.id} profile={user.profile} /> : null}
            </div>
            {closed ? <p className="mt-3 text-sm text-(--text-muted)">個人資料已隨帳號註銷清除。</p> : !user.profile ? (
              <p className="mt-3 text-sm text-(--text-muted)">尚未建立個人資料。</p>
            ) : (
              <dl className="mt-3 grid max-w-2xl grid-cols-2 gap-x-4 gap-y-3 sm:gap-x-6">
                {!realName ? <DetailField label="真實姓名">{user.profile.real_name}</DetailField> : null}
                <DetailField label="聯絡電話">{user.profile.phone}</DetailField>
                <DetailField label="學號">{user.profile.student_id}</DetailField>
                <DetailField label="學校" className="col-span-2 sm:col-span-1">{user.profile.school}</DetailField>
                <DetailField label="系所" className="col-span-2 sm:col-span-1">{user.profile.department}</DetailField>
                <DetailField label="年級">{user.profile.grade}</DetailField>
              </dl>
            )}
          </Card>

          <Card role="region" aria-labelledby="user-account-title" className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <SectionTitle id="user-account-title">帳號資料</SectionTitle>
              {!closed ? <UserAccountEditButton user={user} /> : null}
            </div>
            <dl className="mt-2">
              <DetailField label="Email">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <span className="min-w-0 wrap-anywhere">{closed ? "已清除" : user.email}</span>
                  {!closed ? <EmailVerificationBadge verifiedAt={user.email_verified_at} showSubject /> : null}
                </span>
              </DetailField>
            </dl>
            {!closed && !user.email_verified_at ? (
              <DetailDisclosure title="最近驗證信">
                {verification ? (
                  <dl className="grid grid-cols-2 gap-3">
                    <DetailField label="連結狀態">{verificationLabels[verification.status]}</DetailField>
                    <DetailField label="連結建立時間">{formatDateTime(verification.created_at)}</DetailField>
                    <DetailField label="到期時間">{formatDateTime(verification.expires_at)}</DetailField>
                    {verification.consumed_at ? <DetailField label="停用時間">{formatDateTime(verification.consumed_at)}</DetailField> : null}
                  </dl>
                ) : <p className="text-sm text-(--text-muted)">尚無驗證信紀錄</p>}
              </DetailDisclosure>
            ) : null}
            <DetailDisclosure title="帳號時間紀錄">
              <dl className="grid grid-cols-2 gap-3">
                {user.closed_at ? <DetailField label="註銷時間">{formatDateTime(user.closed_at)}</DetailField> : null}
                {user.email_verified_at && !closed ? <DetailField label="Email 驗證時間">{formatDateTime(user.email_verified_at)}</DetailField> : null}
                <DetailField label="建立時間">{formatDateTime(user.created_at)}</DetailField>
                <DetailField label="更新時間">{formatDateTime(user.updated_at)}</DetailField>
              </dl>
            </DetailDisclosure>
          </Card>
        </div>

      </div>
    </>
  );
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="text-lg leading-snug font-semibold text-(--text-primary)">{children}</h2>;
}

function DetailDisclosure({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md py-2 text-sm font-medium text-(--interactive-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden="true" size={16} className="shrink-0 -rotate-90 group-open:rotate-0" />
        <span>{title}</span>
      </summary>
      <div className="pb-3 sm:pl-5">{children}</div>
    </details>
  );
}

export default withServerErrorReference(AdminUserDetailPage, "/admin/users/[id]");
