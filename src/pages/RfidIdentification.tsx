import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, Search, CheckCircle2, AlertCircle } from "lucide-react";

type RfidCard = {
  uid: string;
  businessName: string;
  applicantId: string | null;
  registeredAt: string;
};

const RfidIdentification = () => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [rfidUid, setRfidUid] = useState("");
  const [rfidLoading, setRfidLoading] = useState(false);
  const [rfidMessage, setRfidMessage] = useState("");
  const [rfidCard, setRfidCard] = useState<RfidCard | null>(null);
  const [isError, setIsError] = useState(false);

  const lookupRfidCard = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const uid = rfidUid.trim();

    if (!/^[a-zA-Z0-9]{1,64}$/.test(uid)) {
      setRfidCard(null);
      setIsError(true);
      setRfidMessage("UID kartu tidak valid.");
      inputRef.current?.focus();
      return;
    }

    setRfidLoading(true);
    setRfidMessage("");
    setRfidCard(null);
    setIsError(false);

    try {
      const apiBase = (
        import.meta.env.VITE_API_BASE_URL ||
        `${window.location.protocol}//${window.location.hostname}:3001`
      ).replace(/\/+$/, "");

      const response = await fetch(
        `${apiBase}/api/rfid-cards/${encodeURIComponent(uid)}`
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setIsError(true);
        setRfidMessage(
          data?.error || "Kartu belum terdaftar. Silakan lakukan pendaftaran UMKM."
        );
        return;
      }

      const card = data?.card ?? data;

      if (
        !card ||
        typeof card.uid !== "string" ||
        typeof card.businessName !== "string"
      ) {
        setIsError(true);
        setRfidMessage("Data kartu dari backend tidak valid.");
        return;
      }

      const foundCard: RfidCard = {
        uid: card.uid,
        businessName: card.businessName,
        applicantId:
          typeof card.applicantId === "string" ? card.applicantId : null,
        registeredAt:
          typeof card.registeredAt === "string" ? card.registeredAt : "",
      };

      setRfidCard(foundCard);
      setRfidMessage("Kartu berhasil ditemukan.");
    } catch {
      setIsError(true);
      setRfidMessage(
        "Backend tidak dapat dihubungi. Pastikan server berjalan di port 3001."
      );
    } finally {
      setRfidLoading(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="container mx-auto flex items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="text-xl font-bold">
              EduChain <span className="text-primary">UMKM</span>
            </p>
            <p className="text-xs text-muted-foreground">
              Smart Economy berbasis Web3
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/home")}
            className="text-sm text-muted-foreground hover:text-primary"
          >
            Tentang EduChain
          </button>
        </div>
      </header>

      <main className="container mx-auto flex max-w-3xl flex-col items-center px-6 py-16">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10">
          <CreditCard className="h-8 w-8 text-primary" />
        </div>

        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Identifikasi Identitas Usaha
        </p>

        <h1 className="text-center text-3xl font-bold md:text-4xl">
          Identifikasi UMKM dengan RFID
        </h1>

        <p className="mt-4 max-w-xl text-center text-muted-foreground">
          Tempelkan kartu RFID pada reader USB untuk menemukan data UMKM yang
          sudah terdaftar di EduChain.
        </p>

        <section className="mt-8 w-full rounded-2xl border border-primary/30 bg-card p-6 shadow-lg md:p-8">
          <form onSubmit={lookupRfidCard} className="space-y-4">
            <label
              htmlFor="rfid-uid"
              className="block text-sm font-medium"
            >
              UID kartu RFID
            </label>

            <input
              ref={inputRef}
              id="rfid-uid"
              type="text"
              value={rfidUid}
              onChange={(event) => setRfidUid(event.target.value)}
              placeholder="Klik di sini, lalu pindai kartu..."
              maxLength={64}
              autoComplete="off"
              autoFocus
              className="w-full rounded-xl border border-border bg-background px-4 py-4 font-mono text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />

            <button
              type="submit"
              disabled={rfidLoading || !rfidUid.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-4 font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Search className="h-4 w-4" />
              {rfidLoading ? "Mencari data UMKM..." : "Identifikasi Kartu"}
            </button>
          </form>

          {rfidMessage && (
            <div
              role="status"
              className={`mt-5 flex items-start gap-3 rounded-xl border p-4 ${
                isError
                  ? "border-destructive/30 bg-destructive/5"
                  : "border-green-500/30 bg-green-500/5"
              }`}
            >
              {isError ? (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
              )}
              <p className="text-sm">{rfidMessage}</p>
            </div>
          )}

          {rfidCard && (
            <div className="mt-5 rounded-xl border border-border p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Data UMKM ditemukan
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {rfidCard.businessName}
              </h2>

              <div className="mt-4 space-y-2 text-sm">
                <p>
                  <span className="text-muted-foreground">UID kartu: </span>
                  <span className="font-mono">{rfidCard.uid}</span>
                </p>
                <p>
                  <span className="text-muted-foreground">ID profil: </span>
                  {rfidCard.applicantId || "Belum ditautkan"}
                </p>
              </div>

              {rfidCard.applicantId ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!rfidCard?.applicantId) return;

                    localStorage.setItem(
                      "educhain.activeRfidCard.v1",
                      JSON.stringify(rfidCard)
                    );

                    navigate("/dashboard", {
                      state: { rfidCard },
                    });
                  }}
                  className="mt-6 w-full rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground"
                >
                  Lanjut ke Dashboard
                </button>
              ) : (
                <p className="mt-5 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                  Kartu ditemukan, tetapi belum ditautkan ke profil UMKM.
                  Profil harus ditautkan sebelum sistem dapat membuka dashboard
                  yang sesuai.
                </p>
              )}
            </div>
          )}
        </section>

        <p className="mt-6 max-w-lg text-center text-xs text-muted-foreground">
          Gunakan kartu yang telah didaftarkan. Identifikasi UID saja tidak
          membuktikan kepemilikan usaha atau menjamin keamanan kartu.
        </p>
      </main>
    </div>
  );
};

export default RfidIdentification;