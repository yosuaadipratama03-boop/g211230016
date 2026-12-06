import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/lib/adminApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/adminApi")>()),
  getAdminMilestones: vi.fn(),
  reviewAdminMilestone: vi.fn(),
}));

import { getAdminMilestones, reviewAdminMilestone, type AdminMilestoneReport } from "@/lib/adminApi";
import AdminMilestones from "./AdminMilestones";

const ID_1 = "11111111-1111-4111-8111-111111111111";
const ID_2 = "22222222-2222-4222-8222-222222222222";

const pending: AdminMilestoneReport = {
  id: ID_1,
  applicantId: "applicant-A-pending",
  businessName: "Usaha A",
  title: "Pengadaan bahan baku",
  dueDate: "2026-11-10",
  description: "Bukti pembelian bahan baku tahap pertama.",
  evidenceUrl: "https://example.com/bukti",
  status: "pending",
  submittedAt: "2026-11-04T00:00:00.000Z",
};
const unsafe: AdminMilestoneReport = {
  ...pending,
  id: ID_2,
  businessName: null,
  title: "Laporan bukti berbahaya",
  evidenceUrl: "javascript:alert(1)",
};
const approved: AdminMilestoneReport = {
  ...pending,
  id: "33333333-3333-4333-8333-333333333333",
  status: "approved",
  reviewedAt: "2026-11-05T00:00:00.000Z",
  reviewerNote: "Bukti sesuai.",
  reviewedBy: "admin",
};

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdminMilestones />
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.mocked(getAdminMilestones).mockReset();
  vi.mocked(reviewAdminMilestone).mockReset();
});

describe("AdminMilestones", () => {
  it("memuat laporan menunggu: judul, nama usaha, deskripsi", async () => {
    vi.mocked(getAdminMilestones).mockResolvedValue([pending]);
    renderPage();
    const row = await screen.findByTestId(`milestone-row-${ID_1}`);
    expect(getAdminMilestones).toHaveBeenCalledWith("pending");
    expect(within(row).getByText("Pengadaan bahan baku")).toBeInTheDocument();
    expect(within(row).getByText("Usaha A")).toBeInTheDocument();
    expect(within(row).getByText("Bukti pembelian bahan baku tahap pertama.")).toBeInTheDocument();
  });

  it("UMKM tanpa nama tetap tampil dengan label cadangan", async () => {
    vi.mocked(getAdminMilestones).mockResolvedValue([unsafe]);
    renderPage();
    const row = await screen.findByTestId(`milestone-row-${ID_2}`);
    expect(within(row).getByText(/nama usaha belum tercatat/i)).toBeInTheDocument();
  });

  it("tautan bukti aman: http/https saja", async () => {
    vi.mocked(getAdminMilestones).mockResolvedValue([pending, unsafe]);
    renderPage();
    const ok = await screen.findByTestId(`milestone-row-${ID_1}`);
    expect(within(ok).getByRole("link", { name: /bukti/i })).toHaveAttribute("href", "https://example.com/bukti");
    const bad = screen.getByTestId(`milestone-row-${ID_2}`);
    expect(within(bad).queryByRole("link")).not.toBeInTheDocument();
    expect(within(bad).getByText(/tautan bukti tidak valid/i)).toBeInTheDocument();
  });

  it("keadaan kosong", async () => {
    vi.mocked(getAdminMilestones).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(/tidak ada laporan/i)).toBeInTheDocument();
  });

  it("filter Semua memanggil API dengan status=all", async () => {
    vi.mocked(getAdminMilestones).mockResolvedValue([pending]);
    renderPage();
    await screen.findByText("Pengadaan bahan baku");
    fireEvent.click(screen.getByRole("button", { name: "Semua" }));
    await waitFor(() => expect(getAdminMilestones).toHaveBeenCalledWith("all"));
  });

  it("laporan yang sudah diperiksa menampilkan catatan & pemeriksa, tanpa tombol Periksa", async () => {
    vi.mocked(getAdminMilestones).mockResolvedValue([approved]);
    renderPage();
    const row = await screen.findByTestId(`milestone-row-${approved.id}`);
    expect(within(row).getByText("Bukti sesuai.")).toBeInTheDocument();
    expect(within(row).getByText(/oleh admin/)).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: "Periksa" })).not.toBeInTheDocument();
  });

  it("setujui dengan catatan → memanggil API lalu memuat ulang daftar", async () => {
    vi.mocked(getAdminMilestones).mockResolvedValue([pending]);
    vi.mocked(reviewAdminMilestone).mockResolvedValue(undefined);
    renderPage();
    const row = await screen.findByTestId(`milestone-row-${ID_1}`);
    fireEvent.click(within(row).getByRole("button", { name: "Periksa" }));
    fireEvent.change(await screen.findByLabelText(/catatan/i), { target: { value: "Bukti sesuai." } });
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    await waitFor(() =>
      expect(reviewAdminMilestone).toHaveBeenCalledWith(ID_1, { status: "approved", reviewerNote: "Bukti sesuai." }),
    );
    await waitFor(() => expect(vi.mocked(getAdminMilestones).mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("tolak tanpa catatan tidak memanggil API", async () => {
    vi.mocked(getAdminMilestones).mockResolvedValue([pending]);
    renderPage();
    const row = await screen.findByTestId(`milestone-row-${ID_1}`);
    fireEvent.click(within(row).getByRole("button", { name: "Periksa" }));
    await screen.findByLabelText(/catatan/i);
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    expect(reviewAdminMilestone).not.toHaveBeenCalled();
  });

  it("error dari server saat memeriksa tampil di dialog", async () => {
    vi.mocked(getAdminMilestones).mockResolvedValue([pending]);
    vi.mocked(reviewAdminMilestone).mockRejectedValue(new Error("Laporan milestone ini sudah diperiksa."));
    renderPage();
    const row = await screen.findByTestId(`milestone-row-${ID_1}`);
    fireEvent.click(within(row).getByRole("button", { name: "Periksa" }));
    await screen.findByLabelText(/catatan/i);
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Laporan milestone ini sudah diperiksa.");
  });
});
