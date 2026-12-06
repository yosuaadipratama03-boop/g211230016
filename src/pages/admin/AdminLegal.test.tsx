import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/lib/adminApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/adminApi")>()),
  getAdminLegal: vi.fn(),
  reviewAdminLegal: vi.fn(),
}));

import { getAdminLegal, reviewAdminLegal, type AdminLegalRecord } from "@/lib/adminApi";
import AdminLegal from "./AdminLegal";

const pendingA: AdminLegalRecord = {
  applicantId: "applicant-A-pending",
  businessName: "Usaha A",
  nib: "1111111111111",
  evidenceUrl: "https://example.com/a",
  status: "pending",
  submittedAt: "2026-11-03T00:00:00.000Z",
  history: [],
};
const pendingZ: AdminLegalRecord = {
  ...pendingA,
  applicantId: "applicant-Z-pending",
  businessName: "Usaha Z",
  nib: "999999999",
  evidenceUrl: "javascript:alert(1)",
};
const rejectedB: AdminLegalRecord = {
  applicantId: "applicant-B-rejected",
  businessName: "Usaha B",
  nib: "2222222222222",
  status: "rejected",
  submittedAt: "2026-11-01T00:00:00.000Z",
  reviewedAt: "2026-11-02T00:00:00.000Z",
  reviewerNote: "Belum lengkap",
  reviewedBy: "admin",
  history: [],
};

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdminLegal />
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.mocked(getAdminLegal).mockReset();
  vi.mocked(reviewAdminLegal).mockReset();
});

describe("AdminLegal", () => {
  it("memuat pengajuan menunggu secara default dan menampilkan NIB", async () => {
    vi.mocked(getAdminLegal).mockResolvedValue([pendingA, pendingZ]);
    renderPage();
    expect(await screen.findByText("Usaha A")).toBeInTheDocument();
    expect(getAdminLegal).toHaveBeenCalledWith("pending");
    expect(screen.getByText("1111111111111")).toBeInTheDocument();
    expect(screen.getByText("Usaha Z")).toBeInTheDocument();
  });

  it("tautan bukti hanya untuk http/https dan aman dibuka", async () => {
    vi.mocked(getAdminLegal).mockResolvedValue([pendingA, pendingZ]);
    renderPage();
    const rowA = await screen.findByTestId("legal-row-applicant-A-pending");
    const link = within(rowA).getByRole("link", { name: /bukti/i });
    expect(link).toHaveAttribute("href", "https://example.com/a");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    const rowZ = screen.getByTestId("legal-row-applicant-Z-pending");
    expect(within(rowZ).queryByRole("link")).not.toBeInTheDocument();
    expect(within(rowZ).getByText(/tautan bukti tidak valid/i)).toBeInTheDocument();
  });

  it("keadaan kosong", async () => {
    vi.mocked(getAdminLegal).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(/tidak ada pengajuan/i)).toBeInTheDocument();
  });

  it("filter Semua memanggil API dengan status=all", async () => {
    vi.mocked(getAdminLegal).mockResolvedValue([pendingA]);
    renderPage();
    await screen.findByText("Usaha A");
    fireEvent.click(screen.getByRole("button", { name: "Semua" }));
    await waitFor(() => expect(getAdminLegal).toHaveBeenCalledWith("all"));
  });

  it("pengajuan yang sudah diperiksa menampilkan catatan & pemeriksa tanpa tombol Periksa", async () => {
    vi.mocked(getAdminLegal).mockResolvedValue([rejectedB]);
    renderPage();
    const row = await screen.findByTestId("legal-row-applicant-B-rejected");
    expect(within(row).getByText("Belum lengkap")).toBeInTheDocument();
    expect(within(row).getByText(/admin/)).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: "Periksa" })).not.toBeInTheDocument();
  });

  it("setujui dengan catatan → memanggil API lalu memuat ulang daftar", async () => {
    vi.mocked(getAdminLegal).mockResolvedValue([pendingA]);
    vi.mocked(reviewAdminLegal).mockResolvedValue(undefined);
    renderPage();
    const row = await screen.findByTestId("legal-row-applicant-A-pending");
    fireEvent.click(within(row).getByRole("button", { name: "Periksa" }));
    fireEvent.change(await screen.findByLabelText(/catatan/i), { target: { value: "NIB cocok" } });
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    await waitFor(() =>
      expect(reviewAdminLegal).toHaveBeenCalledWith("applicant-A-pending", { status: "approved", reviewerNote: "NIB cocok" }),
    );
    await waitFor(() => expect(vi.mocked(getAdminLegal).mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("tolak tanpa catatan tidak memanggil API", async () => {
    vi.mocked(getAdminLegal).mockResolvedValue([pendingA]);
    renderPage();
    const row = await screen.findByTestId("legal-row-applicant-A-pending");
    fireEvent.click(within(row).getByRole("button", { name: "Periksa" }));
    await screen.findByLabelText(/catatan/i);
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    expect(reviewAdminLegal).not.toHaveBeenCalled();
  });

  it("gagal memuat → pesan error", async () => {
    vi.mocked(getAdminLegal).mockRejectedValue(new Error("Tidak dapat terhubung ke server."));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Tidak dapat terhubung ke server.");
  });
});
