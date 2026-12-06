import { useEffect } from "react";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Building2,
  ClipboardCheck,
  History,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ADMIN_SESSION_ENDED_EVENT, adminLogout, getAdminSession } from "@/lib/adminApi";
import { cn } from "@/lib/utils";

const menu: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/pendaftaran", label: "Pendaftaran UMKM", icon: UserPlus },
  { to: "/admin/legalitas", label: "Verifikasi Legalitas UMKM", icon: ShieldCheck },
  { to: "/admin/milestone", label: "Pemeriksaan Laporan Milestone", icon: ClipboardCheck },
  { to: "/admin/umkm", label: "Data UMKM", icon: Building2 },
  { to: "/admin/riwayat", label: "Riwayat Pemeriksaan", icon: History },
];
const AdminLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const session = getAdminSession();

  useEffect(() => {
    const onEnded = () => navigate("/admin/login", { replace: true, state: { from: location.pathname } });
    window.addEventListener(ADMIN_SESSION_ENDED_EVENT, onEnded);
    return () => window.removeEventListener(ADMIN_SESSION_ENDED_EVENT, onEnded);
  }, [navigate, location.pathname]);

  if (!session) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  const handleLogout = () => {
    adminLogout();
    navigate("/admin/login", { replace: true });
  };

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-border bg-card/70 backdrop-blur md:sticky md:top-0 md:flex md:h-screen md:w-72 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-3 px-5 py-4 md:block md:py-6">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-primary-foreground"
              style={{ background: "var(--gradient-mint)" }}
            >
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <p className="font-display text-lg font-semibold">EduChain Admin</p>
              <p className="text-xs text-muted-foreground">Administrator</p>
            </div>
          </div>
        </div>

        <nav aria-label="Menu admin" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-visible md:pb-0">
          <p className="hidden px-3 pb-2 pt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground md:block">
            Menu Admin
          </p>
          {menu.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
          <div className="min-w-0 leading-tight">
            <p className="text-xs text-muted-foreground">Masuk sebagai</p>
            <span className="block truncate text-sm font-medium">{session.username}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
            Keluar
          </Button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-10">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
