import { ExternalLink } from "lucide-react";
import { safeHttpUrl } from "./format";

/** Tautan bukti dari UMKM: hanya http/https yang dijadikan link, dibuka di tab baru tanpa referrer. */
export const EvidenceLink = ({ url }: { url?: string }) => {
  if (!url) return <span className="text-muted-foreground">Tanpa tautan bukti</span>;
  const safe = safeHttpUrl(url);
  if (!safe) return <span className="text-destructive">Tautan bukti tidak valid</span>;
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
    >
      Lihat bukti
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  );
};
