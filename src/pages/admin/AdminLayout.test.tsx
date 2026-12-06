import { beforeEach, describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { getAdminSession, saveAdminSession } from "@/lib/adminApi";
import AdminLayout from "./AdminLayout";

const renderLayout = (path = "/admin") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/login" element={<div>HALAMAN LOGIN</div>} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<div>ISI DASHBOARD</div>} />
          <Route path="legalitas" element={<div>ISI LEGALITAS</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => sessionStorage.clear());

describe("AdminLayout", () => {
  it("tanpa sesi → dialihkan ke login", () => {
    renderLayout();
    expect(screen.getByText("HALAMAN LOGIN")).toBeInTheDocument();
    expect(screen.queryByText("ISI DASHBOARD")).not.toBeInTheDocument();
  });

  it("dengan sesi → menampilkan menu admin, nama admin, dan isi halaman", () => {
    saveAdminSession({ token: "t", username: "admin", expiresAt: Date.now() + 60_000 });
    renderLayout();
    expect(screen.getByText("ISI DASHBOARD")).toBeInTheDocument();
    expect(screen.getByText("admin")).toBeInTheDocument();
    for (const label of [
      "Dashboard",
      "Verifikasi Legalitas UMKM",
      "Pemeriksaan Laporan Milestone",
      "Data UMKM",
      "Riwayat Pemeriksaan",
    ]) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }
  });

  it("menu menandai halaman aktif", () => {
    saveAdminSession({ token: "t", username: "admin", expiresAt: Date.now() + 60_000 });
    renderLayout("/admin/legalitas");
    expect(screen.getByRole("link", { name: "Verifikasi Legalitas UMKM" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  it("keluar → sesi dihapus dan kembali ke login", async () => {
    saveAdminSession({ token: "t", username: "admin", expiresAt: Date.now() + 60_000 });
    renderLayout();
    fireEvent.click(screen.getByRole("button", { name: /keluar/i }));
    expect(screen.getByText("HALAMAN LOGIN")).toBeInTheDocument();
    expect(getAdminSession()).toBeNull();
  });

  it("sesi berakhir di tengah jalan (event) → kembali ke login", () => {
    saveAdminSession({ token: "t", username: "admin", expiresAt: Date.now() + 60_000 });
    renderLayout();
    act(() => {
      sessionStorage.clear();
      window.dispatchEvent(new Event("educhain:admin-session-ended"));
    });
    expect(screen.getByText("HALAMAN LOGIN")).toBeInTheDocument();
  });
});
