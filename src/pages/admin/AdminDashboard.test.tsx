import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/adminApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/adminApi")>()),
  getAdminSummary: vi.fn(),
}));

import { getAdminSummary } from "@/lib/adminApi";
import AdminDashboard from "./AdminDashboard";

const summary = {
  totalUmkm: 3,
  legal: { pending: 1, approved: 1, rejected: 1 },
  milestones: { pending: 2, approved: 0, rejected: 0 },
  pendingTotal: 3,
  funding: null,
};

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.mocked(getAdminSummary).mockReset();
});

describe("AdminDashboard", () => {
  it("menampilkan judul dan subjudul halaman", async () => {
    vi.mocked(getAdminSummary).mockResolvedValue(summary);
    renderPage();
    expect(screen.getByRole("heading", { name: "Dashboard Admin" })).toBeInTheDocument();
    expect(screen.getByText("Pusat pengelolaan dan pemeriksaan UMKM")).toBeInTheDocument();
  });

  it("saat memuat, kartu menampilkan tanda — bukan angka palsu", () => {
    vi.mocked(getAdminSummary).mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(within(screen.getByTestId("stat-total")).getByText("—")).toBeInTheDocument();
    expect(within(screen.getByTestId("stat-pending")).getByText("—")).toBeInTheDocument();
    expect(within(screen.getByTestId("stat-approved")).getByText("—")).toBeInTheDocument();
  });

  it("menampilkan angka dari backend", async () => {
    vi.mocked(getAdminSummary).mockResolvedValue(summary);
    renderPage();
    await waitFor(() => expect(within(screen.getByTestId("stat-total")).getByText("3")).toBeInTheDocument());
    expect(within(screen.getByTestId("stat-pending")).getByText("3")).toBeInTheDocument();
    expect(within(screen.getByTestId("stat-approved")).getByText("1")).toBeInTheDocument();
  });

  it("aktivitas pendanaan jujur: belum terhubung, bukan angka karangan", async () => {
    vi.mocked(getAdminSummary).mockResolvedValue(summary);
    renderPage();
    const card = screen.getByTestId("stat-funding");
    expect(await within(card).findByText(/belum terhubung/i)).toBeInTheDocument();
    expect(within(card).queryByText(/^\d+$/)).not.toBeInTheDocument();
  });

  it("menu pintasan menuju halaman admin dengan jumlah yang menunggu", async () => {
    vi.mocked(getAdminSummary).mockResolvedValue(summary);
    renderPage();
    const legal = await screen.findByRole("link", { name: /Verifikasi Legalitas UMKM/ });
    expect(legal).toHaveAttribute("href", "/admin/legalitas");
    expect(legal).toHaveTextContent("1 menunggu");
    const milestone = screen.getByRole("link", { name: /Pemeriksaan Laporan Milestone/ });
    expect(milestone).toHaveAttribute("href", "/admin/milestone");
    expect(milestone).toHaveTextContent("2 menunggu");
    expect(screen.getByRole("link", { name: /Data UMKM/ })).toHaveAttribute("href", "/admin/umkm");
    expect(screen.getByRole("link", { name: /Riwayat Pemeriksaan/ })).toHaveAttribute("href", "/admin/riwayat");
  });

  it("gagal memuat → pesan error dan tombol coba lagi", async () => {
    vi.mocked(getAdminSummary).mockRejectedValueOnce(new Error("Tidak dapat terhubung ke server."));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Tidak dapat terhubung ke server.");
    vi.mocked(getAdminSummary).mockResolvedValue(summary);
    fireEvent.click(screen.getByRole("button", { name: /coba lagi/i }));
    await waitFor(() => expect(within(screen.getByTestId("stat-total")).getByText("3")).toBeInTheDocument());
  });
});
