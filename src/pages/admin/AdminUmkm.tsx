
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { formatDateTime } from "@/components/admin/format";
import { StatusBadge } from "@/components/admin/StatusBadge";
import {
  AdminAuthError,
  getAdminUmkm,
  type AdminUmkm as UmkmRow,
} from "@/lib/adminApi";
import { cn } from "@/lib/utils";

const matches = (row: UmkmRow, query: string) =>
  [
    row.businessName,
    row.nib,
    row.applicantId,
    row.rfidUid,
  ].some((field) => field?.toLowerCase().includes(query));

const milestoneText = (m: UmkmRow["milestones"]) =>
  m.total === 0
    ? "Belum ada laporan"
    : `${m.pending} menunggu · ${m.approved} disetujui · ${m.rejected} ditolak`;



const RegistrationBadge = ({
  status,
}: {
  status: UmkmRow["registrationStatus"];
}) => {
  const styles = {
    pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
    approved: "bg-green-500/10 text-green-600 border-green-500/20",
    rejected: "bg-red-500/10 text-red-600 border-red-500/20",
    not_registered: "bg-muted text-muted-foreground border-border",
  };

  const labels = {
    pending: "Menunggu pemeriksaan",
    approved: "Disetujui",
    rejected: "Ditolak",
    not_registered: "Belum mendaftar",
  };

  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
        styles[status],
      )}
    >
      {labels[status]}
    </span>
  );
};

const AdminUmkm = () => {
  const [search, setSearch] = useState("");

  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["admin", "umkm"],
    queryFn: getAdminUmkm,
    retry: false,
  });

  const showError = error && !(error instanceof AdminAuthError);
  const query = search.trim().toLowerCase();

  const all = useMemo(() => data ?? [], [data]);

  const rows = useMemo(
    () => (query ? all.filter((row) => matches(row, query)) : all),
    [all, query],
  );

  return (
    <div>
      <AdminPageHeader
        title="Data UMKM"
        description="Identitas, status pendaftaran, dan status legalitas setiap UMKM."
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

      <div className="relative mb-6 max-w-md">
        <Label htmlFor="umkm-search" className="sr-only">
          Cari UMKM
        </Label>

        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />

        <Input
          id="umkm-search"
          className="pl-9"
          placeholder="Cari nama, NIB, ID, atau kartu RFID…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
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
        <p className="text-muted-foreground">Memuat data UMKM…</p>
      )}

      {!isLoading && !showError && all.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Belum ada UMKM yang tercatat.
        </div>
      )}

      {!isLoading && all.length > 0 && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Tidak ada UMKM yang cocok dengan pencarian.
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usaha</TableHead>
                <TableHead>Pendaftaran</TableHead>
                <TableHead>NIB</TableHead>
                <TableHead>Legalitas</TableHead>
                <TableHead>Laporan milestone</TableHead>
                <TableHead>Kartu RFID</TableHead>
                <TableHead>Aktivitas terakhir</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.applicantId}
                  data-testid={`umkm-row-${row.applicantId}`}
                >
                  <TableCell>
                    <p
                      className={cn(
                        "font-medium",
                        !row.businessName &&
                          "italic text-muted-foreground",
                      )}
                    >
                      {row.businessName ?? "Nama usaha belum tercatat"}
                    </p>

                    <p className="max-w-[16rem] truncate font-mono text-xs text-muted-foreground">
                      {row.applicantId}
                    </p>
                  </TableCell>

                  <TableCell>
  <RegistrationBadge status={row.registrationStatus} />
</TableCell>

                  <TableCell className="font-mono text-sm">
                    {row.nib ?? "—"}
                  </TableCell>

                  <TableCell>
                    <StatusBadge status={row.legalStatus} />
                  </TableCell>

                  <TableCell className="text-sm">
                    {milestoneText(row.milestones)}
                  </TableCell>

                  <TableCell className="font-mono text-sm">
                    {row.rfidUid ?? "—"}
                  </TableCell>

                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {formatDateTime(row.lastActivityAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

export default AdminUmkm;
