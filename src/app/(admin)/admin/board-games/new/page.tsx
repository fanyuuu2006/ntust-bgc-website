import { withServerErrorReference } from "@/libs/observability/server-render";
import { getAdminReturnPath } from "@/utils/admin-return";
import { HeadingSection, adminPageGutter } from "@/components/(admin)/admin/HeadingSection";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { BoardGameForm } from "@/components/(admin)/admin/board-games/BoardGameForm";
import { boardGamesService } from "@/services/board-games/board-games.service";

async function NewBoardGamePage({ searchParams }: { searchParams: Promise<{ returnTo?: string | string[] }> }) {
  const returnTo = getAdminReturnPath((await searchParams).returnTo, "/admin/board-games");
  const [categories, locations, nextInventoryNumber] = await Promise.all([
    boardGamesService.listCategories(),
    boardGamesService.listLocations(),
    boardGamesService.getNextInventoryNumber(),
  ]);

  return (
    <>
      <HeadingSection
        breadcrumb={<AdminBreadcrumbs items={[{ href: "/admin", label: "管理總覽" }, { href: returnTo, label: "桌遊管理" }, { label: "新增桌遊" }]} />}
        title="新增桌遊"
        description="填寫桌遊、社產編號與存放資訊。"
      />

      <section className={`${adminPageGutter} max-w-6xl pb-8`}>
        <BoardGameForm returnTo={returnTo} initialValues={nextInventoryNumber === null ? undefined : { inventory_number: String(nextInventoryNumber) }} mode="create" categories={categories} locations={locations} />
      </section>
    </>
  );
}

export default withServerErrorReference(NewBoardGamePage, "/admin/board-games/new");
