import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ReviewDialog } from "./ReviewDialog";

const setup = (onSubmit = vi.fn().mockResolvedValue(undefined)) => {
  const onOpenChange = vi.fn();
  render(
    <ReviewDialog open title="Periksa pengajuan" description="Usaha A" onOpenChange={onOpenChange} onSubmit={onSubmit}>
      <p>Detail pengajuan</p>
    </ReviewDialog>,
  );
  return { onSubmit, onOpenChange };
};

const note = () => screen.getByLabelText(/catatan/i);
const type = (value: string) => fireEvent.change(note(), { target: { value } });

describe("ReviewDialog", () => {
  it("menampilkan judul, deskripsi, dan detail", () => {
    setup();
    expect(screen.getByText("Periksa pengajuan")).toBeInTheDocument();
    expect(screen.getByText("Usaha A")).toBeInTheDocument();
    expect(screen.getByText("Detail pengajuan")).toBeInTheDocument();
  });

  it("setuju tanpa catatan diperbolehkan", async () => {
    const { onSubmit, onOpenChange } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("approved", ""));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("setuju dengan catatan mengirim catatan yang sudah di-trim", async () => {
    const { onSubmit } = setup();
    type("  NIB cocok dengan OSS.  ");
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("approved", "NIB cocok dengan OSS."));
  });

  it("tolak tanpa catatan ditahan dengan pesan, tidak memanggil onSubmit", () => {
    const { onSubmit } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/catatan wajib/i);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("tolak dengan catatan terlalu pendek ditahan", () => {
    const { onSubmit } = setup();
    type("abc");
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/minimal 5/i);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("tolak dengan catatan cukup dikirim", async () => {
    const { onSubmit } = setup();
    type("Dokumen tidak sesuai");
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("rejected", "Dokumen tidak sesuai"));
  });

  it("error dari server tampil dan dialog tetap terbuka", async () => {
    const { onOpenChange } = setup(vi.fn().mockRejectedValue(new Error("Pengajuan ini sudah diperiksa.")));
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Pengajuan ini sudah diperiksa.");
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("tombol nonaktif selama pengiriman agar tidak terkirim dua kali", async () => {
    const { onSubmit } = setup(vi.fn().mockReturnValue(new Promise(() => {})));
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Setujui" })).toBeDisabled());
    expect(screen.getByRole("button", { name: "Tolak" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
