import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  History,
  Hourglass,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminAuthError, getAdminSummary } from "@/lib/adminApi";
import { cn } from "@/lib/utils";

interface StatProps {
  testId: string;
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone: "mint" | "amber" | "muted";
  loading?: boolean;
}

const toneClass = {
  mint: "bg-primary/15 text-primary",
  amber: "bg-accent/15 text-accent",
  muted: "bg-secondary text-muted-foreground",
};

const Stat = ({ testId, label, value, hint, icon: Icon, tone, loading }: StatProps) => (
  <div
    data-testid={testId}
    aria-busy={loading}
    className="rounded-2xl border border-border bg-card/80 p-5 shadow-[var(--shadow-card)]"
  >
    <div className="flex items-start justify-between gap-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", toneClass[tone])}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
    </div>
    <p className={cn("mt-3 font-display font-semibold", value.length > 3 ? "text-xl leading-9" : "text-4xl")}>{value}</p>
    <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
  </div>
);

const AdminDashboard = () => {
  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["admin", "summary"],
    queryFn: getAdminSummary,
    retry: false,
  });

  // Sesi berakhir ditangani layout (redirect ke login); jangan tampilkan sebagai error halaman.
  const showError = error && !(error instanceof AdminAuthError);
  const num = (n: number | undefined) => (n === undefined ? "—" : String(n));

  const shortcuts: { to: string; title: string; text: string; badge?: string; icon: LucideIcon }[] = [
    {
      to: "/admin/legalitas",
      title: "Verifikasi Legalitas UMKM",
      text: "Periksa NIB dan bukti legalitas, lalu setujui atau tolak.",
      badge: data ? `${data.legal.pending} menunggu` : undefined,
      icon: ShieldCheck,
    },
    {
      to: "/admin/milestone",
      title: "Pemeriksaan Laporan Milestone",
      text: "Periksa bukti perkembangan usaha dari UMKM.",
      badge: data ? `${data.milestones.pending} menunggu` : undefined,
      icon: ClipboardCheck,
    },
    {
      to: "/admin/umkm",
      title: "Data UMKM",
      text: "Lihat identitas dan status setiap UMKM.",
      badge: data ? `${data.totalUmkm} terdaftar` : undefined,
      icon: Building2,
    },
    {
      to: "/admin/riwayat",
      title: "Riwayat Pemeriksaan",
      text: "Lihat keputusan dan catatan admin.",
      icon: History,
    },

    {
  to: "/admin/pendaftaran",
  title: "Pendaftaran UMKM",
  text: "Periksa identitas dan informasi usaha dari pendaftar baru.",
  badge: data ? `${data.registrations.pending} menunggu` : undefined,
  icon: UserPlus,
},
  ];

  return (
    <div>
      <AdminPageHeader
        title="Dashboard Admin"
        description="Pusat pengelolaan dan pemeriksaan UMKM"
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={cn("mr-2 h-4 w-4", isFetching && "animate-spin")} aria-hidden="true" />
            Muat ulang
          </Button>
        }
      />

      {showError && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
            {error.message}
          </span>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Coba lagi
          </Button>
        </div>
      )}

      <section aria-label="Ringkasan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          testId="stat-total"
          label="Total UMKM"
          value={num(data?.totalUmkm)}
          hint="UMKM yang pernah mengajukan atau punya kartu RFID"
          icon={Building2}
          tone="mint"
          loading={isLoading}
        />
        <Stat
          testId="stat-pending"
          label="Menunggu pemeriksaan"
          value={num(data?.pendingTotal)}
          hint={data ? `${data.legal.pending} legalitas · ${data.milestones.pending} milestone` : "Legalitas dan milestone"}
          icon={Hourglass}
          tone="amber"
          loading={isLoading}
        />
        <Stat
          testId="stat-approved"
          label="Disetujui"
          value={num(data?.legal.approved)}
          hint={data ? `Legalitas · ${data.milestones.approved} milestone disetujui` : "Legalitas dan milestone"}
          icon={CheckCircle2}
          tone="mint"
          loading={isLoading}
        />
        <Stat
          testId="stat-funding"
          label="Aktivitas pendanaan"
          value="Belum terhubung"
          hint="Data pendanaan ada di kontrak Sepolia; belum dibaca dashboard ini."
          icon={Coins}
          tone="muted"
        />
      </section>

      <section aria-labelledby="menu-admin" className="mt-10">
        <h2 id="menu-admin" className="mb-4 font-display text-xl font-semibold">
          Menu Admin
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {shortcuts.map(({ to, title, text, badge, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="group flex items-start gap-4 rounded-2xl border border-border bg-card/60 p-5 transition-colors hover:border-primary/50 hover:bg-card"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-medium">
                  {title}
                  {badge && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-normal text-primary">{badge}</span>
                  )}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">{text}</span>
              </span>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};

export default AdminDashboard;
