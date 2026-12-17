type PostgrestErrorLike = {
  code?: unknown;
};

export function isPostgrestRangeNotSatisfiable(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as PostgrestErrorLike).code === "PGRST103"
  );
}

export async function readCountedRange<T extends { error: unknown; count: number | null }>(
  query: { range: (from: number, to: number) => PromiseLike<T> },
  from: number,
  to: number,
) {
  const result = await query.range(from, to);
  if (from === 0 || !isPostgrestRangeNotSatisfiable(result.error)) return result;

  // PostgREST drops the exact count on a 416. Reuse the same filters and read
  // only one row to recover the count without mixing rows from different pages.
  const first = await query.range(0, 0);
  if (first.error || first.count === null) return first.error ? first : result;
  return { ...first, data: null };
}
