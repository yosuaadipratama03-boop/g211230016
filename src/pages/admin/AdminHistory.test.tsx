import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/lib/adminApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/adminApi")>()),
  getAdminHistory: vi.fn(),
}));

import { getAdminHistory, type AdminHistoryEntry } from "@/lib/adminApi";
import AdminHistory from "./AdminHistory";

const milestone: AdminHistoryEntry = {
  id: "milestone:1",
  type: "milestone",
  applicantId: "applicant-L1-approved",
  businessName: "Usaha L1",
  subject: "Pengadaan bahan baku",
  status: "approved",
  reviewedAt: "2026-11-21T02:00:00.000Z",
  reviewerNote: "Bukti sesuai",
  reviewedBy: "admin",
};
const legalApproved: AdminHistoryEntry = {
  id: "legal:2",
  type: "legal",
  applicantId: "applicant-L1-approved",
  businessName: "Usaha L1",
  subject: "Verifikasi legalitas",
  status: "approved",
  reviewedAt: "2026-11-20T01:00:00.000Z",
  reviewerNote: "Disetujui oleh admin.",
  reviewedBy: null,
};
const legalRejected: AdminHistoryEntry = {
  ...legalApproved,
  id: "legal:3",
  status: "rejected",
  reviewedAt: "2026-11-07T05:34:04.292Z",
  reviewerNote: "Ditolak karena NIB simulasi",
};

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdminHistory />
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.mocked(getAdminHistory).mockReset();
  vi.mocked(getAdminHistory).mockResolvedValue([milestone, legalApproved, legalRejected]);
});

describe("AdminHistory", () => {
  it("menampilkan keputusan beserta usaha, catatan, dan pemeriksa", async () => {
    renderPage();
    const row = await screen.findByTestId("history-milestone:1");
    expect(within(row).getByText("Usaha L1")).toBeInTheDocument();
    expect(within(row).getByText("Pengadaan bahan baku")).toBeInTheDocument();
    expect(within(row).getByText("Bukti sesuai")).toBeInTheDocument();
    expect(within(row).getByText(/oleh admin/)).toBeInTheDocument();
    expect(within(row).getByText("Disetujui")).toBeInTheDocument();
  });

  it("data lama tanpa pemeriksa tidak menampilkan 'oleh'", async () => {
    renderPage();
    const row = await screen.findByTestId("history-legal:2");
    expect(within(row).getByText("Disetujui oleh admin.")).toBeInTheDocument();
    expect(within(row).queryByText(/^Diperiksa.* oleh /)).not.toBeInTheDocument();
  });

  it("filter jenis: Legalitas menyembunyikan milestone", async () => {
    renderPage();
    await screen.findByTestId("history-milestone:1");
    fireEvent.click(screen.getByRole("button", { name: "Legalitas" }));
    expect(screen.queryByTestId("history-milestone:1")).not.toBeInTheDocument();
    expect(screen.getByTestId("history-legal:2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Milestone" }));
    expect(screen.getByTestId("history-milestone:1")).toBeInTheDocument();
    expect(screen.queryByTestId("history-legal:2")).not.toBeInTheDocument();
  });

  it("filter keputusan: Ditolak hanya menampilkan penolakan", async () => {
    renderPage();
    await screen.findByTestId("history-milestone:1");
    fireEvent.click(screen.getByRole("button", { name: "Ditolak" }));
    expect(screen.getByTestId("history-legal:3")).toBeInTheDocument();
    expect(screen.queryByTestId("history-legal:2")).not.toBeInTheDocument();
    expect(screen.queryByTestId("history-milestone:1")).not.toBeInTheDocument();
  });

  it("kombinasi filter tanpa hasil", async () => {
    renderPage();
    await screen.findByTestId("history-milestone:1");
    fireEvent.click(screen.getByRole("button", { name: "Milestone" }));
    fireEvent.click(screen.getByRole("button", { name: "Ditolak" }));
    expect(screen.getByText(/tidak ada riwayat yang cocok/i)).toBeInTheDocument();
  });

  it("belum ada riwayat sama sekali", async () => {
    vi.mocked(getAdminHistory).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(/belum ada riwayat pemeriksaan/i)).toBeInTheDocument();
  });

  it("gagal memuat → pesan error", async () => {
    vi.mocked(getAdminHistory).mockRejectedValue(new Error("Tidak dapat terhubung ke server."));
    renderPage();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Tidak dapat terhubung ke server."));
  });
});
