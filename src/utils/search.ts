export function normalizeSearchText(value: unknown): string {
  return value == null ? '' : String(value).trim().toLowerCase();
}
