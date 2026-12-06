export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

/** Kembalikan URL hanya jika skemanya http/https. Mencegah javascript:/data: dari data pengguna. */
export function safeHttpUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

/** Tanggal jatuh tempo (YYYY-MM-DD, kalender WIB) → "10 November 2026". */
export function formatDate(value?: string | null): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "—";
  const date = new Date(`${value}T12:00:00+07:00`);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" });
}
