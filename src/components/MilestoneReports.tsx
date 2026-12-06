import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Clock3, FileCheck2, LoaderCircle, Send, ShieldCheck } from "lucide-react";
import {
  getMilestoneReports,
  submitMilestoneReport,
  type MilestoneReport,
} from "@/lib/milestoneApi";

interface MilestoneReportsProps {
  applicantId: string;
  onRefreshTrustScore?: () => void;
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("id-ID");
}

function statusLabel(status: MilestoneReport["status"]): string {
  if (status === "approved") return "Disetujui admin";
  if (status === "rejected") return "Perlu diperbaiki";
  return "Menunggu pemeriksaan";
}

export function MilestoneReports({ applicantId, onRefreshTrustScore }: MilestoneReportsProps) {
  const [reports, setReports] = useState<MilestoneReport[]>([]);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = async (notify = true) => {
    setLoading(true);
    setError("");
    try {
      const rows = await getMilestoneReports(applicantId);
      setReports(rows);
      if (notify) {
        setMessage("Daftar laporan milestone diperbarui.");
        onRefreshTrustScore?.();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Laporan milestone gagal dimuat.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    getMilestoneReports(applicantId)
      .then((rows) => { if (active) setReports(rows); })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Laporan milestone gagal dimuat.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applicantId]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const report = await submitMilestoneReport({
        applicantId,
        title: title.trim(),
        dueDate,
        description: description.trim(),
        evidenceUrl: evidenceUrl.trim(),
      });
      setReports((current) => [report, ...current]);
      setTitle("");
      setDueDate("");
      setDescription("");
      setEvidenceUrl("");
      setMessage("Laporan berhasil dikirim dan menunggu pemeriksaan admin.");
      onRefreshTrustScore?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Laporan milestone gagal dikirim.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="glass rounded-3xl border border-border p-6 md:p-7" aria-labelledby="milestone-reports-title">
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 id="milestone-reports-title" className="font-display text-xl font-bold">Laporan Milestone Usaha</h3>
          <p className="mt-1 text-sm text-muted-foreground">Kirim bukti kemajuan milestone untuk diperiksa admin. Bobot Trust Score maksimal 20 poin dan dihitung oleh backend berdasarkan laporan jatuh tempo.</p>
        </div>
        <button type="button" onClick={() => void refresh(true)} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs hover:bg-secondary disabled:opacity-50">
          <LoaderCircle className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Perbarui
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4 rounded-2xl border border-border bg-background/40 p-4">
        <h4 className="font-semibold">Kirim laporan baru</h4>
        <div>
          <label htmlFor="milestone-title" className="mb-1.5 block text-sm font-medium">Nama milestone *</label>
          <input id="milestone-title" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={100} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" placeholder="Contoh: Pengadaan bahan baku" />
        </div>
        <div>
          <label htmlFor="milestone-due-date" className="mb-1.5 block text-sm font-medium">Tanggal jatuh tempo *</label>
          <input id="milestone-due-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" />
          <p className="mt-1 text-xs text-muted-foreground">Laporan baru masuk penilaian kepatuhan setelah tanggal jatuh temponya.</p>
        </div>
        <div>
          <label htmlFor="milestone-description" className="mb-1.5 block text-sm font-medium">Ringkasan pekerjaan dan penggunaan dana *</label>
          <textarea id="milestone-description" value={description} onChange={(e) => setDescription(e.target.value)} minLength={10} maxLength={500} required rows={3} className="w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" placeholder="Jelaskan pekerjaan yang dilakukan dan hasilnya (10–500 karakter)." />
          <p className="mt-1 text-xs text-muted-foreground">{description.length}/500 karakter.</p>
        </div>
        <div>
          <label htmlFor="milestone-evidence-url" className="mb-1.5 block text-sm font-medium">Tautan bukti pendukung *</label>
          <input id="milestone-evidence-url" type="url" value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} required maxLength={1000} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" placeholder="https://..." />
          <p className="mt-1 text-xs text-muted-foreground">Gunakan tautan dokumen yang dapat diakses pemeriksa yang berwenang. Jangan menaruh data sensitif pada tautan publik.</p>
        </div>
        <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary-glow px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          <Send className="h-4 w-4" /> {submitting ? "Mengirim laporan..." : "Kirim Laporan Milestone"}
        </button>
      </form>

      {message && <p role="status" className="mt-4 text-sm text-primary">{message}</p>}
      {error && <p role="alert" className="mt-4 flex items-start gap-2 text-sm text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}

      <div className="mt-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h4 className="font-semibold">Riwayat laporan</h4>
          <span className="text-xs text-muted-foreground">{reports.length} laporan</span>
        </div>
        {loading && reports.length === 0 && <p className="text-sm text-muted-foreground">Memuat laporan...</p>}
        {!loading && reports.length === 0 && <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Belum ada laporan milestone. Kirim laporan beserta tautan bukti untuk memulai proses pemeriksaan.</p>}
        {reports.map((report) => (
          <article key={report.id} className="rounded-2xl border border-border bg-background/40 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h5 className="font-semibold">{report.title}</h5>
                <p className="mt-1 text-xs text-muted-foreground">Jatuh tempo: {formatDate(`${report.dueDate}T12:00:00`)}</p>
                <p className="mt-1 text-xs text-muted-foreground">Dikirim: {formatDate(report.submittedAt)}</p>
              </div>
              <span className={`inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs ${report.status === "approved" ? "text-primary" : report.status === "rejected" ? "text-destructive" : "text-amber-600"}`}>
                {report.status === "approved" ? <CheckCircle2 className="h-3.5 w-3.5" /> : report.status === "rejected" ? <AlertCircle className="h-3.5 w-3.5" /> : <Clock3 className="h-3.5 w-3.5" />}
                {statusLabel(report.status)}
              </span>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{report.description}</p>
            <a href={report.evidenceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm text-primary underline underline-offset-4">
              <FileCheck2 className="h-4 w-4" /> Buka bukti pendukung
            </a>
            {report.reviewedAt && <p className="mt-2 text-xs text-muted-foreground">Diperiksa: {formatDate(report.reviewedAt)}</p>}
            {report.reviewerNote && <p className="mt-3 rounded-lg bg-secondary/70 p-3 text-sm">Catatan pemeriksa: {report.reviewerNote}</p>}
          </article>
        ))}
      </div>
      <p className="mt-5 text-xs text-muted-foreground">Prototipe: laporan disimpan backend dan status persetujuan ditetapkan admin. Pengiriman tautan saja bukan bukti bahwa isi dokumen sudah diverifikasi.</p>
    </section>
  );
}
