import { Badge } from "@/components/ui/Badge";

export function EmailVerificationBadge({
  verifiedAt,
  closedAt,
  showSubject = false,
}: {
  verifiedAt: string | null;
  closedAt?: string | null;
  showSubject?: boolean;
}) {
  if (closedAt) return <Badge tone="neutral">已註銷</Badge>;
  return (
    <Badge tone={verifiedAt ? "success" : "neutral"}>
      {`${showSubject ? "Email " : ""}${verifiedAt ? "已驗證" : "尚未驗證"}`}
    </Badge>
  );
}
