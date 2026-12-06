import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { EvidenceLink } from "@/components/admin/EvidenceLink";
import { formatDateTime } from "@/components/admin/format";
import { ReviewDialog } from "@/components/admin/ReviewDialog";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { StatusFilter } from "@/components/admin/StatusFilter";
import {
  AdminAuthError,
  getAdminLegal,
  reviewAdminLegal,
  type AdminLegalRecord,
  type ReviewFilter,
} from "@/lib/adminApi";
import { cn } from "@/lib/utils";

const AdminLegal = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<ReviewFilter>("pending");
  const [selected, setSelected] = useState<AdminLegalRecord | null>(null);

  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["admin", "legal", filter],
    queryFn: () => getAdminLegal(filter),
    retry: false,
  });

  const showError = error && !(error instanceof AdminAuthError);
  const rows = data ?? [];

  const handleReview = async (status: "approved" | "rejected", note: string) => {
    if (!selected) return;
    await reviewAdminLegal(selected.applicantId, { status, reviewerNote: note });
    toast.success(status === "approved" ? "Legalitas disetujui." : "Legalitas ditolak.");
    // Muat ulang semua data admin (daftar, ringkasan, UMKM, riwayat).
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
  };

  const previousRejections = (selected?.history ?? []).filter((entry) => entry.status === "rejected");

  return (
    <div>
      <AdminPageHeader
        title="Verifikasi Legalitas UMKM"
        description="Periksa NIB dan bukti legalitas, lalu setujui atau tolak."
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={cn("mr-2 h-4 w-4", isFetching && "animate-spin")} aria-hidden="true" />
            Muat ulang
          </Button>
        }
      />

      <div className="mb-6">
        <StatusFilter value={filter} onChange={setFilter} />
      </div>

      {showError && (
        <div role="alert" className="mb-6 flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <AlertCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
          {error.message}
        </div>
      )}

      {isLoading && <p className="text-muted-foreground">Memuat pengajuan…</p>}

      {!isLoading && !showError && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Tidak ada pengajuan legalitas untuk filter ini.
        </div>
      )}

      <div className="space-y-4">
        {rows.map((record) => (
          <article
            key={record.applicantId}
            data-testid={`legal-row-${record.applicantId}`}
            className="rounded-2xl border border-border bg-card/70 p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-semibold">{record.businessName}</h2>
                  <StatusBadge status={record.status} />
                </div>
                <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">NIB</dt>
                    <dd className="font-mono">{record.nib}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">Diajukan</dt>
                    <dd>{formatDateTime(record.submittedAt)}</dd>
                  </div>
                  <div className="flex gap-2 sm:col-span-2">
                    <dt className="text-muted-foreground">Bukti</dt>
                    <dd>
                      <EvidenceLink url={record.evidenceUrl} />
                    </dd>
                  </div>
                </dl>
              </div>
              {record.status === "pending" && (
                <Button size="sm" onClick={() => setSelected(record)}>
                  Periksa
                </Button>
              )}
            </div>

            {record.reviewedAt && (
              <div className="mt-4 rounded-lg bg-secondary/60 p-3 text-sm">
                <p className="text-xs text-muted-foreground">
                  Diperiksa {formatDateTime(record.reviewedAt)}
                  {record.reviewedBy ? ` oleh ${record.reviewedBy}` : ""}
                </p>
                {record.reviewerNote && <p className="mt-1">{record.reviewerNote}</p>}
              </div>
            )}
          </article>
        ))}
      </div>

      <ReviewDialog
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
        title="Periksa pengajuan legalitas"
        description={selected?.businessName}
        onSubmit={handleReview}
      >
        {selected && (
          <>
            <p>
              <span className="text-muted-foreground">NIB: </span>
              <span className="font-mono">{selected.nib}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Bukti: </span>
              <EvidenceLink url={selected.evidenceUrl} />
            </p>
            {previousRejections.length > 0 && (
              <p className="text-muted-foreground">
                Pernah ditolak {previousRejections.length} kali. Catatan terakhir:{" "}
                {previousRejections[previousRejections.length - 1].reviewerNote || "—"}
              </p>
            )}
          </>
        )}
      </ReviewDialog>
    </div>
  );
};

export default AdminLegal;
