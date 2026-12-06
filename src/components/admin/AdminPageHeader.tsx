import type { ReactNode } from "react";

interface AdminPageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
}

export const AdminPageHeader = ({ title, description, actions }: AdminPageHeaderProps) => (
  <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
    <div>
      <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-muted-foreground">{description}</p>
    </div>
    {actions}
  </header>
);
