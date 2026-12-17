import { RichTextRenderer } from "@/components/RichTextRenderer";
import { storedDescription } from "@/libs/rich-content/description";
import { withServerErrorReference } from "@/libs/observability/server-render";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";

import { BoardGameBorrowingPanel } from "@/components/(public)/board-games/BoardGameBorrowingPanel";
import { BoardGameStatusBadge } from "@/components/(public)/board-games/BoardGameStatusBadge";
import { BoardGameImage } from "@/components/BoardGameImage";
import { BoardGameReviews } from "@/components/(public)/board-games/BoardGameReviews";
import { ReviewAuthorAction } from "@/components/(public)/board-games/ReviewAuthorAction";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ButtonLink } from "@/components/ui/Button";
import {
  createMetadataDescription,
  createMetadataTitle,
  getSafeMetadataImageUrl,
} from "@/libs/metadata-content";
import { resolvePublicViewer } from "@/libs/public-viewer";
import { boardGamesService } from "@/services/board-games/board-games.service";
import { membershipService } from "@/services/memberships/memberships.service";
import { reviewsService } from "@/services/reviews/reviews.service";
import { cn } from "@/utils/className";
import { buildQueryString } from "@/utils/url";
import { redirect } from "next/navigation";
import { getBoardGameDetail } from "./board-game-detail";
import { normalizeBoardGameReviewQuery, shouldCorrectReviewPermalink, type BoardGameReviewSearchParams } from "./review-query";
import { BOARD_GAME_LIST_PATH, getBoardGameReturnLink, normalizeBoardGameReturnTo } from "@/libs/board-game-return";
import { createPublicMetadata } from "@/libs/seo";
import { StructuredData } from "@/components/StructuredData";
import { siteConfigs } from "@/libs/siteConfigs";

type BoardGameDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<BoardGameReviewSearchParams>;
};

async function generateMetadataContent({
  params,
  searchParams,
}: BoardGameDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const reviewQuery = normalizeBoardGameReviewQuery((await searchParams) ?? {});
  const boardGame = await getBoardGameDetail(id);
  const normalizedName = createMetadataDescription(boardGame.name);
  const title = createMetadataTitle(normalizedName);
  const description = createMetadataDescription(
    boardGame.description?.trim() ||
      `查看「${normalizedName}」的分類、位置與借用資訊。`,
  );
  const canonical = `/board-games/${boardGame.id}`;
  const image = getSafeMetadataImageUrl(boardGame.image);

  return {
    ...createPublicMetadata({
      title,
      description,
      canonical,
      image: image ? { url: image, alt: normalizedName } : undefined,
    }),
    ...(reviewQuery.page > 1 || reviewQuery.sort !== "popular" || reviewQuery.search || reviewQuery.rating || reviewQuery.targetReviewId !== undefined
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

async function BoardGameDetailPage({
  params,
  searchParams,
}: BoardGameDetailPageProps) {
  const { id } = await params;
  const boardGame = await getBoardGameDetail(id);
  const rawSearchParams = (await searchParams) ?? {};
  const reviewQuery = normalizeBoardGameReviewQuery(rawSearchParams);
  const returnTo = normalizeBoardGameReturnTo(rawSearchParams.returnTo);
  const contextualReturn = getBoardGameReturnLink(returnTo);
  const preservedReturn = contextualReturn ? returnTo : undefined;

  const [viewer, reviewAggregate, targetLocation] = await Promise.all([
    resolvePublicViewer(),
    reviewsService.getAggregate(boardGame.id),
    typeof reviewQuery.targetReviewId === "string"
      ? reviewsService.resolvePublicNewestLocation(boardGame.id, reviewQuery.targetReviewId, reviewQuery.pageSize)
      : Promise.resolve(null),
  ]);

  const targetRequested = reviewQuery.targetReviewId !== undefined;
  const targetUnavailable = targetRequested && targetLocation === null;
  const effectiveReviewQuery = targetLocation
    ? { ...reviewQuery, page: targetLocation.page, search: undefined, rating: undefined, sort: "newest" as const }
    : targetRequested
      ? { ...reviewQuery, page: 1, search: undefined, rating: undefined, sort: "newest" as const }
      : reviewQuery;

  if (targetLocation) {
    if (shouldCorrectReviewPermalink(rawSearchParams, targetLocation)) {
      redirect(`/board-games/${boardGame.id}?${buildQueryString({
        review: targetLocation.reviewId,
        reviewSort: "newest",
        reviewPage: targetLocation.page,
        returnTo: preservedReturn,
      })}#review-${targetLocation.reviewId}`);
    }
  }

  const reviews = await reviewsService.listPublic(boardGame.id, effectiveReviewQuery, viewer.user?.id);

  if (!targetRequested && reviews.totalPages > 0 && reviewQuery.page > reviews.totalPages) {
    redirect(`/board-games/${boardGame.id}?${buildQueryString({
      reviewPage: reviews.totalPages,
      reviewSearch: reviewQuery.search,
      reviewRating: reviewQuery.rating,
      reviewSort: reviewQuery.sort === "popular" ? undefined : reviewQuery.sort,
      returnTo: preservedReturn,
    })}`);
  }

  const user = viewer.status === "resolved" ? viewer.user : null;
  const [currentMembership, existingBorrowing, ownReview] = user
    ? await Promise.all([
        membershipService.getCurrentMembershipByUserId(user.id),
        boardGamesService.getOpenBorrowingForUserAndBoardGame(
          user.id,
          boardGame.id,
        ),
        user.email_verified_at ? reviewsService.findOwn(user.id, boardGame.id) : Promise.resolve(null),
      ])
    : [null, null, null];

  return (
    <section className="py-8">
      <StructuredData
        data={{
          "@context": "https://schema.org",
          "@type": "Game",
          name: boardGame.name,
          description: createMetadataDescription(
            boardGame.description?.trim() || `查看「${boardGame.name}」的桌遊資訊。`,
          ),
          url: new URL(`/board-games/${boardGame.id}`, siteConfigs.url).toString(),
          ...(getSafeMetadataImageUrl(boardGame.image)
            ? { image: new URL(getSafeMetadataImageUrl(boardGame.image)!, siteConfigs.url).toString() }
            : {}),
        }}
      />
      <div className="container">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs items={[{ href: "/", label: "首頁" }, { href: BOARD_GAME_LIST_PATH, label: "桌遊" }, { label: boardGame.name }]} />
          {contextualReturn ? (
            <ButtonLink href={contextualReturn.href} variant="text" size="sm" className="mt-2 min-h-11 px-0 text-sm">
              <ChevronLeft aria-hidden="true" className="size-4" />
              {contextualReturn.label}
            </ButtonLink>
          ) : null}

          <div className="mt-5 grid min-w-0 gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
            <div
              className={cn(
                "relative aspect-4/3 overflow-hidden rounded-2xl border",
                boardGame.image
                  ? "border-(--border-muted) bg-(--surface-default)"
                  : "border-(--border-default) bg-(--surface-subtle)",
              )}
            >
              <BoardGameImage
                boardGame={boardGame}
                className={
                  boardGame.image
                    ? "h-full w-full object-contain"
                    : "h-full w-full object-contain p-[22%] opacity-60"
                }
              />
            </div>

            <div className="min-w-0">
              <header className="min-w-0 space-y-2">
                <BoardGameStatusBadge status={boardGame.status} />
                <h1 className="wrap-anywhere text-2xl leading-tight font-semibold text-(--text-primary) sm:text-3xl">
                  {boardGame.name}
                </h1>
              </header>

              <dl className="mt-5 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 py-1 text-sm">
                <dt className="text-(--text-muted)">分類</dt>
                <dd className="min-w-0 wrap-anywhere font-medium text-(--text-primary)">
                  {boardGame.category.name}
                </dd>
                <dt className="text-(--text-muted)">位置</dt>
                <dd className="min-w-0 wrap-anywhere font-medium text-(--text-primary)">
                  {boardGame.location.name}
                </dd>
                <dt className="text-(--text-muted)">社產編號</dt>
                <dd className="min-w-0 wrap-anywhere font-medium text-(--text-primary)">
                  #{boardGame.inventory_number}
                </dd>
              </dl>

              <div className="mt-5">
                {viewer.status === "unavailable" ? (
                  <div
                    role="status"
                    className="rounded-xl border border-(--border-default) bg-(--surface-subtle) p-4 text-sm leading-6 text-(--text-muted)"
                  >
                    目前暫時無法確認登入狀態，請稍後重新整理後再試。
                  </div>
                ) : (
                  <BoardGameBorrowingPanel
                    status={boardGame.status}
                    isAuthenticated={Boolean(user)}
                    isCurrentAcademicYearMember={Boolean(currentMembership)}
                    existingBorrowing={existingBorrowing}
                    boardGameId={boardGame.id}
                    boardGameName={boardGame.name}
                  />
                )}
              </div>
            </div>
          </div>

          <section
            className="mt-8 max-w-4xl border-t border-(--border-muted) pt-6"
            aria-labelledby="board-game-description"
          >
            <h2
              id="board-game-description"
              className="text-xl font-semibold text-(--text-primary)"
            >
              桌遊介紹
            </h2>
            <RichTextRenderer {...storedDescription(boardGame)} content={boardGame.description || "目前尚未補充這款桌遊的介紹。"} className="mt-3" />
          </section>

          <BoardGameReviews
            boardGameId={boardGame.id}
            aggregate={reviewAggregate}
            reviews={reviews}
            query={effectiveReviewQuery}
            targetReviewId={targetLocation?.reviewId}
            targetUnavailable={targetUnavailable}
            returnTo={preservedReturn}
            likeEligibility={viewer.status === "unavailable" ? "unavailable" : !user ? "anonymous" : !user.email_verified_at ? "unverified" : "verified"}
            authorAction={<ReviewAuthorAction boardGameId={boardGame.id} ownReview={ownReview} eligibility={viewer.status === "unavailable" ? "unavailable" : !user ? "anonymous" : !user.email_verified_at ? "unverified" : "verified"} />}
          />
        </div>
      </div>
    </section>
  );
}

export const generateMetadata = withServerErrorReference(generateMetadataContent, "/board-games/[id]");
export default withServerErrorReference(BoardGameDetailPage, "/board-games/[id]");
