import { cn } from "@/lib/utils";

export type BadgeStatus = "pending" | "approved" | "rejected" | "not_submitted";

const config: Record<BadgeStatus, { label: string; className: string }> = {
  pending: { label: "Menunggu", className: "bg-accent/15 text-accent" },
  approved: { label: "Disetujui", className: "bg-primary/15 text-primary" },
  rejected: { label: "Ditolak", className: "bg-destructive/15 text-destructive" },
  not_submitted: { label: "Belum diajukan", className: "bg-secondary text-muted-foreground" },
};

export const StatusBadge = ({ status, className }: { status: BadgeStatus; className?: string }) => {
  const { label, className: tone } = config[status];
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", tone, className)}>
      {label}
    </span>
  );
};
