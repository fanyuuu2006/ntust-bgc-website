export const detailId = "f0f06984-44a8-4d81-ace5-c4ace4c56e40";
export const detailViewer = {
  getCurrentUser: async () => ({ id: "admin", email_verified_at: "2026-09-01" }),
  isAdminByUserId: async () => true,
};

export function detailRecord(props = {}) {
  const history = { data: [], page: 1, pageSize: 10, total: 0, totalPages: 0 };
  return {
    id: detailId, name: "使用者名稱", email: "qa@example.invalid",
    created_at: "2026-09-01", updated_at: "2026-09-01", avatar: null, profile: null,
    closed_at: null, email_verified_at: null, verification: null, academicYear: null,
    memberships: history, officerPositions: history, currentMembership: null, currentPositions: [],
    activity: { borrowings: 0, openBorrowings: 0 }, attendances: history,
    ...props,
  };
}
