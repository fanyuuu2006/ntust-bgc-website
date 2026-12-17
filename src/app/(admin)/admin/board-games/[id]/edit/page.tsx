import { withServerErrorReference } from "@/libs/observability/server-render";
import { getAdminReturnPath } from "@/utils/admin-return";
import { ButtonLink } from "@/components/ui/Button";
import { notFound } from "next/navigation";
import { HeadingSection, adminPageGutter } from "@/components/(admin)/admin/HeadingSection";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { BoardGameForm } from "@/components/(admin)/admin/board-games/BoardGameForm";
import { BoardNotFoundError } from "@/services/board-games/board-games.errors";
import { boardGamesService } from "@/services/board-games/board-games.service";

type BoardGameEditPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
};

async function BoardGameEditPage({
  params,
  searchParams,
}: BoardGameEditPageProps) {
  const { id } = await params;
  const requestedReturn = (await searchParams).returnTo;
  const borrowingPath = "/admin/board-games/borrowings";
  const fromBorrowings = requestedReturn === borrowingPath || (
    typeof requestedReturn === "string" &&
    getAdminReturnPath(requestedReturn, borrowingPath) !== borrowingPath
  );
  const returnTo = getAdminReturnPath(requestedReturn, fromBorrowings ? borrowingPath : "/admin/board-games");

  let boardGame;

  try {
    boardGame = await boardGamesService.getBoardGameById(id);
  } catch (error) {
    if (error instanceof BoardNotFoundError) {
      notFound();
    }
    throw error;
  }

  const [categories, locations] = await Promise.all([
    boardGamesService.listCategories(),
    boardGamesService.listLocations(),
  ]);

  return (
    <>
      <HeadingSection
        breadcrumb={<AdminBreadcrumbs items={[{ href: "/admin", label: "管理總覽" }, { href: fromBorrowings ? "/admin/board-games" : returnTo, label: "桌遊管理" }, { label: "編輯桌遊" }]} />}
        title="編輯桌遊"
        description={`更新「${boardGame.name}」的基本與管理資訊。`}
        actions={
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`/board-games/${boardGame.id}`} variant="text">
              查看公開頁面
            </ButtonLink>
          </div>
        }
      />

      <section className={`${adminPageGutter} max-w-6xl pb-8`}>
        <BoardGameForm
          returnTo={returnTo}
          mode="edit"
          boardGameId={id}
          initialImage={boardGame.image}
          categories={categories}
          locations={locations}
          initialValues={{
            name: boardGame.name,
            inventory_number: String(boardGame.inventory_number),
            description: boardGame.description ?? "",
            description_format: boardGame.description_format,
            rich_description: boardGame.rich_description,
            category_id: boardGame.category_id,
            location_id: boardGame.location_id,
            status: boardGame.status,
          }}
        />
      </section>
    </>
  );
}

export default withServerErrorReference(BoardGameEditPage, "/admin/board-games/[id]/edit");
