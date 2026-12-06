import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, safeHttpUrl } from "./format";

describe("safeHttpUrl", () => {
  it("menerima http dan https", () => {
    expect(safeHttpUrl("https://example.com/bukti")).toBe("https://example.com/bukti");
    expect(safeHttpUrl("http://example.com")).toBe("http://example.com");
  });
  it("menolak skema berbahaya dan nilai tak valid", () => {
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("JaVaScRiPt:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,<script>1</script>")).toBeNull();
    expect(safeHttpUrl("bukan url")).toBeNull();
    expect(safeHttpUrl("")).toBeNull();
    expect(safeHttpUrl(undefined)).toBeNull();
  });
});

describe("formatDateTime", () => {
  it("— untuk kosong atau tidak valid", () => {
    expect(formatDateTime(undefined)).toBe("—");
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime("bukan tanggal")).toBe("—");
  });
  it("memformat tanggal valid", () => {
    expect(formatDateTime("2026-11-03T05:00:00.000Z")).toContain("2026");
  });
});

describe("formatDate", () => {
  it("memformat tanggal YYYY-MM-DD dan — untuk tidak valid", () => {
    expect(formatDate("2026-11-10")).toContain("2026");
    expect(formatDate("2026-13-99")).toBe("—");
    expect(formatDate(undefined)).toBe("—");
  });
});
