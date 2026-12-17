/**
 * 建立多欄位的 ilike OR 查詢字串，並跳脫 % 與 _ 這兩個
 * Postgres LIKE / ILIKE 的萬用字元，避免使用者輸入干擾查詢。
 *
 * 例如 buildIlikeSearch(["name", "email"], "50%off")
 * → "name.ilike.%50\%off%,email.ilike.%50\%off%"
 */
export function buildIlikePattern(keyword: string): string {
  const escaped = keyword.replace(/[%_]/g, (c) => `\\${c}`);
  return `%${escaped}%`;
}

export function buildIlikeSearch(fields: string[], keyword: string): string {
  const pattern = buildIlikePattern(keyword);
  return fields.map((field) => `${field}.ilike.${pattern}`).join(",");
}

export function buildNumericSearch(fields: string[], keyword: string): string {
  if (!/^\d+$/.test(keyword)) {
    return "";
  }

  return fields.map((field) => `${field}.eq.${keyword}`).join(",");
}

export class SearchResultLimitExceededError extends Error {
  constructor() {
    super("符合這個關鍵字的資料太多，請縮小搜尋範圍後再匯出。");
  }
}

export function assertCompleteSearch(count: number | null, returnedRows: number) {
  if (count === null || count > returnedRows) throw new SearchResultLimitExceededError();
}
