import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/lib/adminApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/adminApi")>()),
  adminLogin: vi.fn(),
  getAdminSession: vi.fn(),
}));

import { adminLogin, getAdminSession } from "@/lib/adminApi";
import AdminLogin from "./AdminLogin";

const renderLogin = (initial: string | { pathname: string; state?: unknown } = "/admin/login") =>
  render(
    <MemoryRouter initialEntries={[initial]}>
      <Routes>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<div>HALAMAN DASHBOARD</div>} />
        <Route path="/admin/legalitas" element={<div>HALAMAN LEGALITAS</div>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.mocked(adminLogin).mockReset();
  vi.mocked(getAdminSession).mockReset();
  vi.mocked(getAdminSession).mockReturnValue(null);
});

describe("AdminLogin", () => {
  it("menampilkan field username, password, dan tombol masuk", () => {
    renderLogin();
    expect(screen.getByLabelText(/username/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: /masuk/i })).toBeInTheDocument();
  });

  it("login berhasil → menuju dashboard admin", async () => {
    vi.mocked(adminLogin).mockResolvedValue({ token: "t", username: "admin", expiresAt: Date.now() + 1000 });
    renderLogin();
    fireEvent.change(screen.getByLabelText(/username/i), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "pw-rahasia" } });
    fireEvent.click(screen.getByRole("button", { name: /masuk/i }));
    expect(adminLogin).toHaveBeenCalledWith("admin", "pw-rahasia");
    expect(await screen.findByText("HALAMAN DASHBOARD")).toBeInTheDocument();
  });

  it("kembali ke halaman tujuan semula setelah login", async () => {
    vi.mocked(adminLogin).mockResolvedValue({ token: "t", username: "admin", expiresAt: Date.now() + 1000 });
    renderLogin({ pathname: "/admin/login", state: { from: "/admin/legalitas" } });
    fireEvent.change(screen.getByLabelText(/username/i), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "pw-rahasia" } });
    fireEvent.click(screen.getByRole("button", { name: /masuk/i }));
    expect(await screen.findByText("HALAMAN LEGALITAS")).toBeInTheDocument();
  });

  it("login gagal → pesan error tampil dan tetap di halaman login", async () => {
    vi.mocked(adminLogin).mockRejectedValue(new Error("Username atau password salah."));
    renderLogin();
    fireEvent.change(screen.getByLabelText(/username/i), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "salah" } });
    fireEvent.click(screen.getByRole("button", { name: /masuk/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Username atau password salah.");
    expect(screen.queryByText("HALAMAN DASHBOARD")).not.toBeInTheDocument();
  });

  it("tombol masuk nonaktif saat field kosong", () => {
    renderLogin();
    expect(screen.getByRole("button", { name: /masuk/i })).toBeDisabled();
  });

  it("sudah punya sesi valid → langsung ke dashboard", async () => {
    vi.mocked(getAdminSession).mockReturnValue({ token: "t", username: "admin", expiresAt: Date.now() + 60_000 });
    renderLogin();
    await waitFor(() => expect(screen.getByText("HALAMAN DASHBOARD")).toBeInTheDocument());
  });
});
