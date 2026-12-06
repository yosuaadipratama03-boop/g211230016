import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { EvidenceLink } from "@/components/admin/EvidenceLink";
import { formatDate, formatDateTime } from "@/components/admin/format";
import { ReviewDialog } from "@/components/admin/ReviewDialog";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { StatusFilter } from "@/components/admin/StatusFilter";
import {
  AdminAuthError,
  getAdminMilestones,
  reviewAdminMilestone,
  type AdminMilestoneReport,
  type ReviewFilter,
} from "@/lib/adminApi";
import { cn } from "@/lib/utils";

const AdminMilestones = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<ReviewFilter>("pending");
  const [selected, setSelected] = useState<AdminMilestoneReport | null>(null);

  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["admin", "milestones", filter],
    queryFn: () => getAdminMilestones(filter),
    retry: false,
  });

  const showError = error && !(error instanceof AdminAuthError);
  const rows = data ?? [];

  const handleReview = async (status: "approved" | "rejected", note: string) => {
    if (!selected) return;
    await reviewAdminMilestone(selected.id, { status, reviewerNote: note });
    toast.success(status === "approved" ? "Laporan milestone disetujui." : "Laporan milestone ditolak.");
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
  };

  return (
    <div>
      <AdminPageHeader
        title="Pemeriksaan Laporan Milestone"
        description="Periksa bukti perkembangan usaha dari UMKM."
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

      {isLoading && <p className="text-muted-foreground">Memuat laporan…</p>}

      {!isLoading && !showError && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Tidak ada laporan milestone untuk filter ini.
        </div>
      )}

      <div className="space-y-4">
        {rows.map((report) => (
          <article
            key={report.id}
            data-testid={`milestone-row-${report.id}`}
            className="rounded-2xl border border-border bg-card/70 p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-semibold">{report.title}</h2>
                  <StatusBadge status={report.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {report.businessName ?? "Nama usaha belum tercatat"}
                </p>
              </div>
              {report.status === "pending" && (
                <Button size="sm" onClick={() => setSelected(report)}>
                  Periksa
                </Button>
              )}
            </div>

            <p className="mt-3 text-sm">{report.description}</p>

            <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Jatuh tempo</dt>
                <dd>{formatDate(report.dueDate)}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Dikirim</dt>
                <dd>{formatDateTime(report.submittedAt)}</dd>
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <dt className="text-muted-foreground">Bukti</dt>
                <dd>
                  <EvidenceLink url={report.evidenceUrl} />
                </dd>
              </div>
            </dl>

            {report.reviewedAt && (
              <div className="mt-4 rounded-lg bg-secondary/60 p-3 text-sm">
                <p className="text-xs text-muted-foreground">
                  Diperiksa {formatDateTime(report.reviewedAt)}
                  {report.reviewedBy ? ` oleh ${report.reviewedBy}` : ""}
                </p>
                {report.reviewerNote && <p className="mt-1">{report.reviewerNote}</p>}
              </div>
            )}
          </article>
        ))}
      </div>

      <ReviewDialog
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
        title="Periksa laporan milestone"
        description={selected ? `${selected.title} — ${selected.businessName ?? "nama usaha belum tercatat"}` : undefined}
        onSubmit={handleReview}
      >
        {selected && (
          <>
            <p>{selected.description}</p>
            <p>
              <span className="text-muted-foreground">Bukti: </span>
              <EvidenceLink url={selected.evidenceUrl} />
            </p>
          </>
        )}
      </ReviewDialog>
    </div>
  );
};

export default AdminMilestones;
