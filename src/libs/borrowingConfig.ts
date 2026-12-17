export const borrowingConfig = {
  defaultDurationDays: 7,
} as const;
import type { BorrowingStatus } from "@/types/database";

export const openBorrowingStatuses: readonly BorrowingStatus[] = ["pending", "approved", "borrowed"];
