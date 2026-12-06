import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const MIN_REJECT_NOTE = 5;
const MAX_NOTE = 500;

interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
  onSubmit: (status: "approved" | "rejected", note: string) => Promise<void>;
}

/** Dialog pemeriksaan: admin menyetujui/menolak dan bisa memberi catatan. Tolak wajib catatan. */
export const ReviewDialog = ({ open, onOpenChange, title, description, children, onSubmit }: ReviewDialogProps) => {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (open) {
      setNote("");
      setError(null);
    }
  }, [open]);

  const submit = async (status: "approved" | "rejected") => {
    if (inFlight.current) return;
    const trimmed = note.trim();
    if (status === "rejected" && trimmed.length < MIN_REJECT_NOTE) {
      setError(
        trimmed.length === 0
          ? `Catatan wajib diisi saat menolak pengajuan (minimal ${MIN_REJECT_NOTE} karakter).`
          : `Catatan terlalu pendek (minimal ${MIN_REJECT_NOTE} karakter).`,
      );
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(status, trimmed);
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pemeriksaan gagal disimpan.");
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (submitting ? undefined : onOpenChange(next))}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {children && <div className="space-y-2 text-sm">{children}</div>}

        <div className="space-y-2">
          <Label htmlFor="review-note">Catatan pemeriksaan</Label>
          <Textarea
            id="review-note"
            rows={4}
            maxLength={MAX_NOTE}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={submitting}
            placeholder="Opsional saat menyetujui, wajib saat menolak. Catatan terlihat oleh UMKM."
          />
          <p className="text-right text-xs text-muted-foreground">
            {note.length}/{MAX_NOTE}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="destructive" disabled={submitting} onClick={() => submit("rejected")}>
            Tolak
          </Button>
          <Button type="button" disabled={submitting} onClick={() => submit("approved")}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            Setujui
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
