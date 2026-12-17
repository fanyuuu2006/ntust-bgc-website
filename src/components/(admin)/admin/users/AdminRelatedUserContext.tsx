import { ButtonLink } from "@/components/ui/Button";

export function AdminRelatedUserContext({ userHref, clearHref }: { userHref?: string; clearHref: string }) {
  if (!userHref) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-3 text-sm">
      <span className="font-medium text-(--text-primary)">僅顯示此使用者的紀錄</span>
      <ButtonLink href={userHref} variant="text" size="sm" className="min-h-11">
        返回使用者詳情
      </ButtonLink>
      <ButtonLink href={clearHref} variant="text" size="sm" className="min-h-11">
        移除使用者篩選
      </ButtonLink>
    </div>
  );
}
