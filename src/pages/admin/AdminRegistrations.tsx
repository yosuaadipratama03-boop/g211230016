
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { formatDateTime } from "@/components/admin/format";
import { ReviewDialog } from "@/components/admin/ReviewDialog";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { StatusFilter } from "@/components/admin/StatusFilter";
import {
  AdminAuthError,
  getAdminRegistrations,
  reviewAdminRegistration,
  type AdminRegistration,
  type ReviewFilter,
} from "@/lib/adminApi";
import { cn } from "@/lib/utils";

const AdminRegistrations = () => {
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<ReviewFilter>("pending");
  const [selected, setSelected] = useState<AdminRegistration | null>(null);

  const {
    data,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["admin", "registrations", filter],
    queryFn: () => getAdminRegistrations(filter),
    retry: false,
  });

  const showError = error && !(error instanceof AdminAuthError);
  const rows = data ?? [];

  const handleReview = async (
    status: "approved" | "rejected",
    note: string,
  ) => {
    if (!selected) return;

    await reviewAdminRegistration(selected.applicantId, {
      status,
      reviewerNote: note,
    });

    toast.success(
      status === "approved"
        ? "Pendaftaran UMKM berhasil disetujui."
        : "Pendaftaran UMKM berhasil ditolak.",
    );

    setSelected(null);

    void queryClient.invalidateQueries({
      queryKey: ["admin"],
    });
  };

  return (
    <div>
      <AdminPageHeader
        title="Pendaftaran UMKM"
        description="Periksa identitas dan informasi usaha sebelum menyetujui atau menolak pendaftaran."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              className={cn(
                "mr-2 h-4 w-4",
                isFetching && "animate-spin",
              )}
              aria-hidden="true"
            />
            Muat ulang
          </Button>
        }
      />

      <div className="mb-6">
        <StatusFilter value={filter} onChange={setFilter} />
      </div>

      {showError && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
        >
          <AlertCircle
            className="h-4 w-4 text-destructive"
            aria-hidden="true"
          />
          {error.message}
        </div>
      )}

      {isLoading && (
        <p className="text-muted-foreground">
          Memuat data pendaftaran UMKM…
        </p>
      )}

      {!isLoading && !showError && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Tidak ada pendaftaran UMKM untuk filter ini.
        </div>
      )}

      <div className="space-y-4">
        {rows.map((record) => (
          <article
            key={record.applicantId}
            data-testid={`registration-row-${record.applicantId}`}
            className="rounded-2xl border border-border bg-card/70 p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-semibold">
                    {record.businessName}
                  </h2>
                  <StatusBadge status={record.status} />
                </div>

                <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">Pemilik</dt>
                    <dd>{record.ownerName}</dd>
                  </div>

                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">Telepon</dt>
                    <dd>{record.phone}</dd>
                  </div>

                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">Kategori</dt>
                    <dd>{record.category}</dd>
                  </div>

                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">Diajukan</dt>
                    <dd>{formatDateTime(record.submittedAt)}</dd>
                  </div>

                  <div className="flex gap-2 sm:col-span-2">
                    <dt className="shrink-0 text-muted-foreground">
                      Alamat
                    </dt>
                    <dd>{record.address}</dd>
                  </div>

                  <div className="sm:col-span-2">
                    <dt className="mb-1 text-muted-foreground">
                      Deskripsi usaha
                    </dt>
                    <dd className="whitespace-pre-wrap">
                      {record.description}
                    </dd>
                  </div>
                </dl>
              </div>

              {record.status === "pending" && (
                <Button
                  size="sm"
                  onClick={() => setSelected(record)}
                >
                  Periksa
                </Button>
              )}
            </div>

            {record.reviewedAt && (
              <div className="mt-4 rounded-lg bg-secondary/60 p-3 text-sm">
                <p className="text-xs text-muted-foreground">
                  Diperiksa {formatDateTime(record.reviewedAt)}
                  {record.reviewedBy
                    ? ` oleh ${record.reviewedBy}`
                    : ""}
                </p>

                {record.reviewerNote && (
                  <p className="mt-1">
                    Catatan: {record.reviewerNote}
                  </p>
                )}
              </div>
            )}
          </article>
        ))}
      </div>

      <ReviewDialog
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
        title="Periksa pendaftaran UMKM"
        description={selected?.businessName}
        onSubmit={handleReview}
      >
        {selected && (
          <>
            <p>
              <span className="text-muted-foreground">
                Nama pemilik:{" "}
              </span>
              {selected.ownerName}
            </p>

            <p>
              <span className="text-muted-foreground">
                Nomor telepon:{" "}
              </span>
              {selected.phone}
            </p>

            <p>
              <span className="text-muted-foreground">
                Kategori:{" "}
              </span>
              {selected.category}
            </p>

            <p>
              <span className="text-muted-foreground">
                Alamat:{" "}
              </span>
              {selected.address}
            </p>

            <p className="whitespace-pre-wrap">
              <span className="text-muted-foreground">
                Deskripsi usaha:{" "}
              </span>
              {selected.description}
            </p>
          </>
        )}
      </ReviewDialog>
    </div>
  );
};

export default AdminRegistrations;
