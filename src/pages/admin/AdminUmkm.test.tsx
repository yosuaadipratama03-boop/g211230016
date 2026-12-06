import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/lib/adminApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/adminApi")>()),
  getAdminUmkm: vi.fn(),
}));

import { getAdminUmkm, type AdminUmkm as UmkmRow } from "@/lib/adminApi";
import AdminUmkm from "./AdminUmkm";

const a: UmkmRow = {
  applicantId: "applicant-A-pending",
  businessName: "Usaha A",
  nib: "1111111111111",
  legalStatus: "pending",
  rfidUid: "0000000001",
  milestones: { pending: 1, approved: 1, rejected: 0, total: 2 },
  lastActivityAt: "2026-11-06T00:00:00.000Z",
};
const c: UmkmRow = {
  applicantId: "applicant-C-rfid-only",
  businessName: "Usaha C",
  nib: null,
  legalStatus: "not_submitted",
  rfidUid: "0000000003",
  milestones: { pending: 0, approved: 0, rejected: 0, total: 0 },
  lastActivityAt: "2026-11-09T00:00:00.000Z",
};
const noName: UmkmRow = { ...c, applicantId: "applicant-N-noname", businessName: null, rfidUid: null };

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdminUmkm />
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.mocked(getAdminUmkm).mockReset();
});

describe("AdminUmkm", () => {
  it("menampilkan identitas, NIB, status legalitas, milestone, dan kartu RFID", async () => {
    vi.mocked(getAdminUmkm).mockResolvedValue([a, c]);
    renderPage();
    const rowA = await screen.findByTestId("umkm-row-applicant-A-pending");
    expect(within(rowA).getByText("Usaha A")).toBeInTheDocument();
    expect(within(rowA).getByText("1111111111111")).toBeInTheDocument();
    expect(within(rowA).getByText("Menunggu")).toBeInTheDocument();
    expect(within(rowA).getByText(/1 menunggu/)).toBeInTheDocument();
    expect(within(rowA).getByText("0000000001")).toBeInTheDocument();
  });

  it("UMKM tanpa pengajuan: badge Belum diajukan, NIB —, belum ada laporan", async () => {
    vi.mocked(getAdminUmkm).mockResolvedValue([c]);
    renderPage();
    const row = await screen.findByTestId("umkm-row-applicant-C-rfid-only");
    expect(within(row).getByText("Belum diajukan")).toBeInTheDocument();
    expect(within(row).getByText(/belum ada laporan/i)).toBeInTheDocument();
    expect(within(row).getAllByText("—").length).toBeGreaterThanOrEqual(1);
  });

  it("nama usaha kosong memakai label cadangan", async () => {
    vi.mocked(getAdminUmkm).mockResolvedValue([noName]);
    renderPage();
    expect(await screen.findByText(/nama usaha belum tercatat/i)).toBeInTheDocument();
  });

  it("pencarian menyaring berdasarkan nama, NIB, atau ID", async () => {
    vi.mocked(getAdminUmkm).mockResolvedValue([a, c]);
    renderPage();
    await screen.findByTestId("umkm-row-applicant-A-pending");
    const search = screen.getByLabelText(/cari umkm/i);
    fireEvent.change(search, { target: { value: "usaha c" } });
    expect(screen.queryByTestId("umkm-row-applicant-A-pending")).not.toBeInTheDocument();
    expect(screen.getByTestId("umkm-row-applicant-C-rfid-only")).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "1111111" } });
    expect(screen.getByTestId("umkm-row-applicant-A-pending")).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "tidak-ada" } });
    expect(screen.getByText(/tidak ada umkm yang cocok/i)).toBeInTheDocument();
  });

  it("belum ada data sama sekali", async () => {
    vi.mocked(getAdminUmkm).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(/belum ada umkm/i)).toBeInTheDocument();
  });

  it("gagal memuat → pesan error", async () => {
    vi.mocked(getAdminUmkm).mockRejectedValue(new Error("Tidak dapat terhubung ke server."));
    renderPage();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Tidak dapat terhubung ke server."));
  });
});
