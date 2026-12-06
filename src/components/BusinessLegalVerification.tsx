import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileCheck2,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  getLegalVerificationStatus,
  submitLegalVerification,
  type LegalVerificationStatus,
} from "@/lib/legalVerificationApi";

interface BusinessLegalVerificationProps {
  applicantId: string;
  onStatusChange?: (status: LegalVerificationStatus) => void;
  onRefreshTrustScore?: () => void;
}

const dateLabel = (value?: string | null) => {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("id-ID");
};

const statusLabel = (value: LegalVerificationStatus["status"]) => {
  switch (value) {
    case "approved":
      return "Disetujui";
    case "rejected":
      return "Ditolak";
    case "pending":
      return "Menunggu pemeriksaan";
    default:
      return "Belum mengajukan";
  }
};

const statusStyle = (value: LegalVerificationStatus["status"]) => {
  switch (value) {
    case "approved":
      return "border-primary/30 bg-primary/10 text-primary";
    case "rejected":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    case "pending":
      return "border-amber-500/30 bg-amber-500/10 text-amber-600";
    default:
      return "border-border bg-secondary text-muted-foreground";
  }
};

export function BusinessLegalVerification({
  applicantId,
  onStatusChange,
  onRefreshTrustScore,
}: BusinessLegalVerificationProps) {
  const [status, setStatus] = useState<LegalVerificationStatus>({
    status: "not_submitted",
  });

  const [businessName, setBusinessName] = useState("");
  const [nib, setNib] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refreshStatus = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result = await getLegalVerificationStatus(applicantId);

      setStatus(result);
      onStatusChange?.(result);

      // Paksa backend menghitung ulang Trust Score meskipun status tidak berubah.
      onRefreshTrustScore?.();

      setMessage(
        "Status legalitas diperbarui. Trust Score sedang dihitung ulang.",
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Status legalitas gagal dimuat.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let alive = true;

    getLegalVerificationStatus(applicantId)
      .then((result) => {
        if (!alive) return;

        setStatus(result);
        onStatusChange?.(result);
      })
      .catch((e: unknown) => {
        if (alive) {
          setError(
            e instanceof Error
              ? e.message
              : "Status legalitas gagal dimuat.",
          );
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [applicantId, onStatusChange]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setMessage("");
    setSubmitting(true);

    try {
      const result = await submitLegalVerification({
        applicantId,
        businessName: businessName.trim(),
        nib: nib.trim(),
        evidenceUrl: evidenceUrl.trim() || undefined,
      });

      setStatus(result);
      onStatusChange?.(result);

      setMessage(
        "Pengajuan berhasil dikirim. Trust Score baru bertambah setelah pengajuan diperiksa dan disetujui.",
      );

      setNib("");
      setEvidenceUrl("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Pengajuan legalitas gagal dikirim.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const approved = status.status === "approved";
  const pending = status.status === "pending";
  const rejected = status.status === "rejected";
  const history = status.history ?? [];

  return (
    <section
      className="glass rounded-3xl border border-border p-6 md:p-7"
      aria-labelledby="legal-verification-title"
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <ShieldCheck className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <h3
            id="legal-verification-title"
            className="font-display text-xl font-bold"
          >
            Verifikasi Legalitas Usaha
          </h3>

          <p className="mt-1 text-sm text-muted-foreground">
            Ajukan data NIB untuk diperiksa oleh admin. Poin Trust Score
            diberikan hanya setelah status disetujui.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshStatus()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs hover:bg-secondary disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
          />
          Perbarui
        </button>
      </div>

      {/* Status pengajuan terbaru */}
      <div className="mt-5 rounded-2xl border border-border bg-background/50 p-4">
        <div className="flex items-center gap-2">
          {approved ? (
            <CheckCircle2 className="h-5 w-5 text-primary" />
          ) : pending ? (
            <Clock3 className="h-5 w-5 text-amber-500" />
          ) : rejected ? (
            <AlertCircle className="h-5 w-5 text-destructive" />
          ) : (
            <FileCheck2 className="h-5 w-5 text-muted-foreground" />
          )}

          <span className="font-semibold">
            {approved
              ? "Legalitas disetujui"
              : pending
                ? "Menunggu pemeriksaan admin"
                : rejected
                  ? "Pengajuan perlu diperbaiki"
                  : "Belum mengajukan verifikasi"}
          </span>

          <span className="ml-auto rounded-full border border-border px-2.5 py-1 font-mono text-xs">
            {approved ? "20/20" : "0/20"}
          </span>
        </div>

        {status.businessName && (
          <p className="mt-2 text-sm text-muted-foreground">
            Nama usaha: {status.businessName}
          </p>
        )}

        {status.submittedAt && (
          <p className="mt-1 text-xs text-muted-foreground">
            Diajukan: {dateLabel(status.submittedAt)}
          </p>
        )}

        {status.reviewedAt && (
          <p className="mt-1 text-xs text-muted-foreground">
            Diperiksa: {dateLabel(status.reviewedAt)}
          </p>
        )}

        {status.reviewerNote && (
          <p className="mt-3 rounded-lg bg-secondary/70 p-3 text-sm">
            Catatan pemeriksa: {status.reviewerNote}
          </p>
        )}
      </div>

      {/* Form pengajuan dan pengajuan ulang */}
      {!pending && !approved && (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="legal-business-name"
              className="mb-1.5 block text-sm font-medium"
            >
              Nama usaha sesuai dokumen *
            </label>

            <input
              id="legal-business-name"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              minLength={3}
              maxLength={100}
              required
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
              placeholder="Nama usaha pada dokumen NIB"
            />
          </div>

          <div>
            <label
              htmlFor="legal-nib"
              className="mb-1.5 block text-sm font-medium"
            >
              Nomor Induk Berusaha (NIB) *
            </label>

            <input
              id="legal-nib"
              value={nib}
              onChange={(e) => setNib(e.target.value)}
              minLength={5}
              maxLength={30}
              required
              className="w-full rounded-xl border border-border bg-background px-4 py-3 font-mono text-sm outline-none focus:border-primary"
              placeholder="Masukkan nomor NIB"
            />
          </div>

          <div>
            <label
              htmlFor="legal-evidence-url"
              className="mb-1.5 block text-sm font-medium"
            >
              Tautan bukti dokumen (opsional)
            </label>

            <input
              id="legal-evidence-url"
              type="url"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
              placeholder="https://..."
            />

            <p className="mt-1.5 text-xs text-muted-foreground">
              Gunakan tautan yang aman dan hanya bisa diakses pemeriksa yang
              berwenang. Jangan menaruh dokumen sensitif di tautan publik.
            </p>
          </div>

          {rejected && (
            <p className="text-sm text-muted-foreground">
              Perbaiki data sesuai catatan pemeriksa sebelum mengajukan ulang.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary-glow px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting
              ? "Mengirim..."
              : rejected
                ? "Ajukan Ulang Verifikasi"
                : "Ajukan Verifikasi Legalitas"}
          </button>
        </form>
      )}

      {/* Riwayat verifikasi legalitas */}
      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h4 className="font-display text-base font-bold">
            Riwayat Verifikasi Legalitas
          </h4>

          <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">
            {history.length} riwayat
          </span>
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-4 text-center">
            <FileCheck2 className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />

            <p className="text-sm text-muted-foreground">
              Belum ada riwayat pemeriksaan legalitas.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {[...history].reverse().map((entry, index) => (
              <div
                key={`${entry.submittedAt}-${index}`}
                className="rounded-xl border border-border bg-background/50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    {entry.businessName}
                  </p>

                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${statusStyle(entry.status)}`}
                  >
                    {statusLabel(entry.status)}
                  </span>
                </div>

                <p className="mt-2 text-xs text-muted-foreground">
                  Diajukan: {dateLabel(entry.submittedAt)}
                </p>

                {entry.reviewedAt && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Diperiksa: {dateLabel(entry.reviewedAt)}
                  </p>
                )}

                {entry.reviewerNote && (
                  <div className="mt-3 rounded-lg bg-secondary/70 p-3">
                    <p className="text-xs font-semibold">
                      Catatan pemeriksa
                    </p>

                    <p className="mt-1 text-sm text-muted-foreground">
                      {entry.reviewerNote}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Informasi status */}
      {pending && (
        <p className="mt-4 text-sm text-muted-foreground">
          Pengajuan sudah diterima. Tunggu pemeriksaan admin; pengguna tidak
          dapat menyetujui pengajuannya sendiri.
        </p>
      )}

      {approved && (
        <p className="mt-4 text-sm text-primary">
          Verifikasi disetujui. Gunakan tombol Perbarui untuk memuat status
          dan menghitung ulang Trust Score.
        </p>
      )}

      {message && (
        <p role="status" className="mt-4 text-sm text-primary">
          {message}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Prototipe: pemeriksaan dilakukan manual oleh admin. Pengiriman NIB
        bukan bukti bahwa dokumen sudah diverifikasi.
      </p>
    </section>
  );
}
