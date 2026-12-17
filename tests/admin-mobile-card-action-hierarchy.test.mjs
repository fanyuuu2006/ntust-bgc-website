import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("bulk-enabled mobile cards keep their action area and replace its interaction in selection mode", async () => {
  const sources = await Promise.all([
    read("src/components/(admin)/admin/board-games/BoardGameTable.tsx"),
    read("src/components/(admin)/admin/memberships/MembershipRecords.tsx"),
    read("src/components/(admin)/admin/memberships/RegisterKeyTable.tsx"),
    read("src/components/(admin)/admin/events/AttendanceRecords.tsx"),
    read("src/components/(admin)/admin/purchase-suggestions/PurchaseSuggestionList.tsx"),
  ]);

  const actionArea = await read("src/components/(admin)/admin/AdminCardSelectionActions.tsx");
  assert.match(actionArea, /inert=\{active\}/);
  assert.match(actionArea, /active \? "invisible"/);
  assert.match(actionArea, /absolute inset-0/);
  for (const source of sources) {
    assert.match(source, /<AdminCardSelectionActions\b[\s\S]*?active=\{mobileBulkMode\}/);
  }

  assert.match(sources[0], /<AdminCardSelectionActions[\s\S]*<BoardGameRowActions/);
  assert.match(sources[1], /<AdminCardSelectionActions[\s\S]*<MembershipRowActions/);
  assert.match(sources[2], /<AdminCardSelectionActions[\s\S]*<RegisterKeyActions/);
  assert.match(sources[3], /<AdminCardSelectionActions[\s\S]*<AttendanceRowActions/);
  assert.match(sources[4], /<AdminCardSelectionActions[\s\S]*<PurchaseSuggestionActions/);
});

test("desktop row actions remain present for all five collections", async () => {
  const [boardGames, memberships, registerKeys, attendances, suggestions] =
    await Promise.all([
      read("src/components/(admin)/admin/board-games/BoardGameTable.tsx"),
      read("src/components/(admin)/admin/memberships/MembershipRecords.tsx"),
      read("src/components/(admin)/admin/memberships/RegisterKeyTable.tsx"),
      read("src/components/(admin)/admin/events/AttendanceRecords.tsx"),
      read("src/components/(admin)/admin/purchase-suggestions/PurchaseSuggestionList.tsx"),
    ]);

  assert.match(boardGames, /<TableCell className="whitespace-nowrap text-right">[\s\S]*<BoardGameRowActions/);
  assert.match(memberships, /<TableCell className="whitespace-nowrap text-right">[\s\S]*<MembershipRowActions/);
  assert.match(registerKeys, /<TableCell className="text-right">[\s\S]*<RegisterKeyActions/);
  assert.match(attendances, /<TableCell className="whitespace-nowrap text-right">[\s\S]*<AttendanceRowActions/);
  assert.match(suggestions, /<TableCell className="min-w-56 text-right">[\s\S]*<PurchaseSuggestionActions/);
});
