import { withServerErrorReference } from "@/libs/observability/server-render";
import { Suspense } from "react";
import type { Metadata } from "next";
import { MembershipActivationForm } from "@/components/(authenticated)/memberships/MembershipActivationForm";
import { CurrentMembershipCard } from "@/components/(authenticated)/memberships/CurrentMembershipCard";
import { MembershipHistory } from "@/components/(authenticated)/memberships/MembershipHistory";
import { MembershipRecordsLoading } from "@/components/(authenticated)/memberships/MembershipRecordsLoading";
import {
  MembershipRecordsResults,
  type MembershipRecordsResultQuery,
} from "@/components/(authenticated)/memberships/MembershipRecordsResults";
import { MembershipRecordsToolbar } from "@/components/(authenticated)/memberships/MembershipRecordsToolbar";
import { PageHeader } from "@/components/PageHeader";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { getCurrentUser } from "@/libs/auth";
import {
  normalizePageSizeOption,
  readSingleQueryValue,
} from "@/libs/query-params";
import { membershipService } from "@/services/memberships/memberships.service";
import type { MembershipStatus, MembershipType } from "@/types/database";
import { buildQueryString } from "@/utils/url";

export const metadata: Metadata = {
  title: "社員資格",
};

type MembershipSearchParams = {
  page?: string | string[];
  pageSize?: string | string[];
  search?: string | string[];
  type?: string | string[];
  status?: string | string[];
  orderBy?: string | string[];
  orderDirection?: string | string[];
};

type MembershipsPageProps = {
  searchParams: Promise<MembershipSearchParams>;
};

async function MembershipsPage({
  searchParams,
}: MembershipsPageProps) {
  const user = await getCurrentUser();
  if (!user) return null;

  const params = await searchParams;
  const type = readSingleQueryValue(params.type);
  const status = readSingleQueryValue(params.status);
  const orderBy = readSingleQueryValue(params.orderBy);
  const orderDirection = readSingleQueryValue(params.orderDirection);
  const queryInput = {
    page: normalizePositiveInteger(readSingleQueryValue(params.page)),
    pageSize: String(normalizePageSizeOption(params.pageSize, [12], 12)),
    search: readSingleQueryValue(params.search),
    type: isMembershipType(type) ? type : undefined,
    status: isMembershipStatus(status) ? status : undefined,
    orderBy: orderBy === "academic_year" ? "academic_year" : undefined,
    orderDirection:
      orderDirection === "asc"
        ? "asc"
        : orderDirection === "desc"
          ? "desc"
          : undefined,
  };
  const academicYears = await membershipService.listAcademicYears();
  const currentAcademicYear = academicYears.find((year) => year.is_current);
  const currentYearMembership = currentAcademicYear
    ? await membershipService.getMembershipByUserIdAndAcademicYearId(
        user.id,
        currentAcademicYear.id,
      )
    : null;
  const mayActivate = Boolean(currentAcademicYear) && (
    !currentYearMembership ||
    ["expired", "cancelled"].includes(currentYearMembership.status)
  );
  const resultQuery: MembershipRecordsResultQuery = {
    page: Number(queryInput.page ?? "1"),
    pageSize: Number(queryInput.pageSize ?? "12"),
    search: queryInput.search?.trim() || undefined,
    type: queryInput.type,
    status: queryInput.status,
    orderBy: "academic_year",
    orderDirection:
      queryInput.orderDirection === "asc"
        ? ("asc" as const)
          : ("desc" as const),
  };
  const resultQueryKey = buildQueryString(resultQuery);
  const activationForm = mayActivate && currentAcademicYear ? (
    <MembershipActivationForm
      academicYearLabel={currentAcademicYear.year}
      rejoining={Boolean(currentYearMembership)}
    />
  ) : null;

  return (
    <section className="container max-w-5xl space-y-8 py-8">
      <PageHeader breadcrumb={<Breadcrumbs items={[{ href: "/dashboard", label: "儀表板" }, { label: "社員資格" }]} />}
        eyebrow="社員"
        title="社員資格"
        description="查看本學年度的社員資格與完整社員紀錄。"
      />

      {currentYearMembership ? (
        <CurrentMembershipCard membership={currentYearMembership}>{activationForm}</CurrentMembershipCard>
      ) : !currentAcademicYear ? (
        <Card surface="subtle" className="p-5 sm:p-6">
          <h2 className="font-semibold text-(--text-primary)">
            目前尚未設定可入社的學年度
          </h2>
          <p className="mt-2 text-sm leading-6 text-(--text-muted)">
            社團尚未開放新的學年度入社；既有社員紀錄仍可在下方查看。
          </p>
        </Card>
      ) : activationForm ? <Card surface="elevated" className="p-5 sm:p-6">{activationForm}</Card> : null}

      <MembershipHistory
        controls={<MembershipRecordsToolbar query={resultQuery} />}
      >
        <Suspense
          key={resultQueryKey}
          fallback={<MembershipRecordsLoading />}
        >
          <MembershipRecordsResults
            userId={user.id}
            currentMembershipId={currentYearMembership?.id}
            query={resultQuery}
          />
        </Suspense>
      </MembershipHistory>
    </section>
  );
}

function isMembershipType(value: string | undefined): value is MembershipType {
  return value === "annual" || value === "lifetime";
}

function isMembershipStatus(
  value: string | undefined,
): value is MembershipStatus {
  return ["pending", "active", "expired", "suspended", "cancelled"].includes(
    value ?? "",
  );
}

function normalizePositiveInteger(value: string | undefined) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? String(parsed) : undefined;
}

export default withServerErrorReference(MembershipsPage, "/memberships");
