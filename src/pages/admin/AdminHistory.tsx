import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { formatDateTime } from "@/components/admin/format";
import { SegmentedControl } from "@/components/admin/SegmentedControl";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { AdminAuthError, getAdminHistory } from "@/lib/adminApi";
import { cn } from "@/lib/utils";

type TypeFilter = "all" | "legal" | "milestone";
type DecisionFilter = "all" | "approved" | "rejected";

const typeOptions: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Semua jenis" },
  { value: "legal", label: "Legalitas" },
  { value: "milestone", label: "Milestone" },
];
const decisionOptions: { value: DecisionFilter; label: string }[] = [
  { value: "all", label: "Semua keputusan" },
  { value: "approved", label: "Disetujui" },
  { value: "rejected", label: "Ditolak" },
];

const AdminHistory = () => {
  const [type, setType] = useState<TypeFilter>("all");
  const [decision, setDecision] = useState<DecisionFilter>("all");

  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["admin", "history"],
    queryFn: getAdminHistory,
    retry: false,
  });

  const showError = error && !(error instanceof AdminAuthError);
  const all = data ?? [];
  const rows = all.filter(
    (entry) => (type === "all" || entry.type === type) && (decision === "all" || entry.status === decision),
  );

  return (
    <div>
      <AdminPageHeader
        title="Riwayat Pemeriksaan"
        description="Keputusan dan catatan admin untuk legalitas dan laporan milestone."
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={cn("mr-2 h-4 w-4", isFetching && "animate-spin")} aria-hidden="true" />
            Muat ulang
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap gap-3">
        <SegmentedControl<TypeFilter> label="Filter jenis" value={type} options={typeOptions} onChange={setType} />
        <SegmentedControl<DecisionFilter> label="Filter keputusan" value={decision} options={decisionOptions} onChange={setDecision} />
      </div>

      {showError && (
        <div role="alert" className="mb-6 flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <AlertCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
          {error.message}
        </div>
      )}

      {isLoading && <p className="text-muted-foreground">Memuat riwayat…</p>}

      {!isLoading && !showError && all.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Belum ada riwayat pemeriksaan.
        </div>
      )}

      {all.length > 0 && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Tidak ada riwayat yang cocok dengan filter.
        </div>
      )}

      <div className="space-y-3">
        {rows.map((entry) => (
          <article
            key={entry.id}
            data-testid={`history-${entry.id}`}
            className="rounded-2xl border border-border bg-card/70 p-5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                {entry.type === "legal" ? "Legalitas" : "Milestone"}
              </span>
              <StatusBadge status={entry.status} />
            </div>
            <h2 className="mt-2 font-display text-lg font-semibold">{entry.businessName ?? "Nama usaha belum tercatat"}</h2>
            <p className="text-sm text-muted-foreground">{entry.subject}</p>
            {entry.reviewerNote && <p className="mt-3 rounded-lg bg-secondary/60 p-3 text-sm">{entry.reviewerNote}</p>}
            <p className="mt-3 text-xs text-muted-foreground">
              Diperiksa {formatDateTime(entry.reviewedAt)}
              {entry.reviewedBy ? ` oleh ${entry.reviewedBy}` : ""}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
};

export default AdminHistory;
