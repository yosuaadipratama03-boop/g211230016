import { TrustRegistryPanel } from "@/components/TrustRegistryPanel";
import { BlockchainEscrowPanel } from "@/components/BlockchainEscrowPanel";
import { motion } from "framer-motion";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useEffect, useState, type FormEvent } from "react";
import { useAccount } from "wagmi";
import { API_BASE_URL, fetchTrustScore } from "@/lib/trustScoreApi";
import { BusinessLegalVerification } from "@/components/BusinessLegalVerification";
import { MilestoneReports } from "@/components/MilestoneReports";
import { getOrCreateApplicantId } from "@/lib/applicantId";
import { type LegalVerificationStatus } from "@/lib/legalVerificationApi";
import {
  ArrowLeft, ArrowUpRight, Wallet, TrendingUp, Users, GraduationCap,
  Coins, CheckCircle2, Clock, PlayCircle, Award, BarChart3, Activity,
  Link2, Bell, Search, Settings, Sparkles, Trash2, Rocket, Pencil, Save, X
} from "lucide-react";
import { useProposal, setProposal, AVAILABLE_MODULES } from "@/lib/proposalStore";
import { CertificationCard, CertStatusBadge } from "@/components/CertificationCard";
import { useCertification } from "@/lib/certStore";
import { type TrustResult } from "@/lib/trustScore";
import { TrustScoreCard, TrustInline } from "@/components/TrustScore";
import { ModuleDetailDialog } from "@/components/ModuleDetailDialog";
import { getModuleContent, type ModuleContent } from "@/lib/moduleContent";
import { EducationQuiz } from "@/components/EducationQuiz";
import {
  getQuizById,
  resetQuiz,
  useQuizResults,
  type QuizDef,
  type QuizResult
} from "@/lib/quizStore";
import {
  ModuleCompletionDialog,
  type ModuleCompletion
} from "@/components/ModuleCompletionDialog";

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
};

const buildStats = (p: ReturnType<typeof useProposal>) => [
  {
    label: "Funding Demo",
    value: p ? `${p.raisedEth} ETH` : "0 ETH",
    change: p ? "Simulasi" : "—",
    icon: Wallet,
    accent: "primary" as const,
  },
  {
    label: "Investor Demo",
    value: p ? p.investors.toLocaleString() : "0",
    change: p ? "Simulasi" : "—",
    icon: Users,
    accent: "primary" as const,
  },
  {
    label: "EDU Tokens (Demo)",
    value: p ? `${p.modules.length * 50}` : "0",
    change: p ? "Simulasi" : "—",
    icon: Coins,
    accent: "accent" as const,
  },
  {
    label: "Reputasi (Demo)",
    value: p ? `${60 + p.modules.length * 6}/100` : "—",
    change: p ? "Perkiraan" : "—",
    icon: Award,
    accent: "accent" as const,
  },
];

const milestones = [
  { name: "Riset pasar & validasi", status: "done", amount: "12.5 ETH", date: "12 Mar 2026" },
  { name: "Pengadaan bahan baku", status: "done", amount: "18.0 ETH", date: "28 Mar 2026" },
  { name: "Produksi batch pertama", status: "active", amount: "15.0 ETH", date: "In progress" },
  { name: "Distribusi & marketing", status: "pending", amount: "9.5 ETH", date: "—" },
];

const baseCourses = [
  {
    title: "Manajemen Keuangan UMKM",
    progress: 100,
    status: "Sertifikasi NFT",
    quizId: "finance",
  },
  {
    title: "Pemasaran Digital Lanjutan",
    progress: 72,
    status: "Sedang berjalan",
    quizId: "marketing",
  },
  {
    title: "Strategi Ekspansi Pasar",
    progress: 30,
    status: "Modul 3/10",
    quizId: undefined,
  },
  {
    title: "Smart Contract untuk Bisnis",
    progress: 0,
    status: "Belum dimulai",
    quizId: undefined,
  },
  {
    title: "Pelaporan Penggunaan Dana",
    progress: 0,
    status: "Belum dimulai",
    quizId: "fundReporting",
  },
  {
    title: "Keamanan Wallet dan Transaksi Web3",
    progress: 0,
    status: "Belum dimulai",
    quizId: "walletSecurity",
  },
];

const txs = [
  { hash: "0xa3f...82bc", type: "Fund Released", amount: "+12.5 ETH", time: "2 menit lalu", positive: true },
  { hash: "0x8d2...41ac", type: "Investor Deposit", amount: "+0.8 ETH", time: "14 menit lalu", positive: true },
  { hash: "0xf91...09de", type: "Course Reward", amount: "+50 EDU", time: "1 jam lalu", positive: true },
  { hash: "0x4b7...77fa", type: "Milestone Locked", amount: "−9.5 ETH", time: "3 jam lalu", positive: false },
  { hash: "0xc12...3b8e", type: "Investor Deposit", amount: "+2.4 ETH", time: "5 jam lalu", positive: true },
];

const Dashboard = () => {
  const location = useLocation();
  const storedProposal = useProposal();

    // Identitas UMKM dari pendaftaran yang telah disetujui admin.
  const [registration, setRegistration] = useState<{
    applicantId: string;
    businessName: string;
    status: "pending" | "approved" | "rejected";
    reviewerNote: string;
  } | null>(null);

  const [registrationLoading, setRegistrationLoading] = useState(true);
  const [registrationError, setRegistrationError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const checkRegistration = async () => {
      const applicantId = localStorage.getItem(
        "educhain.applicantId.v1"
      );

      if (!applicantId) {
        if (!cancelled) {
          setRegistration(null);
          setRegistrationError(
            "Identitas pendaftaran UMKM tidak ditemukan. Silakan daftar terlebih dahulu."
          );
          setRegistrationLoading(false);
        }
        return;
      }

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/registrations/${encodeURIComponent(applicantId)}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Gagal memeriksa status pendaftaran UMKM."
          );
        }

        if (!cancelled) {
          setRegistration({
            applicantId: data.applicantId,
            businessName: data.businessName,
            status: data.status,
            reviewerNote: data.reviewerNote ?? "",
          });
          setRegistrationError("");
        }
      } catch (error) {
        if (!cancelled) {
          setRegistrationError(
            error instanceof Error
              ? error.message
              : "Tidak dapat menghubungi backend."
          );
        }
      } finally {
        if (!cancelled) {
          setRegistrationLoading(false);
        }
      }
    };

    void checkRegistration();

    return () => {
      cancelled = true;
    };
  }, []);

  // Status pemindaian RFID
  const [rfidUid, setRfidUid] = useState("");
  const [rfidLoading, setRfidLoading] = useState(false);
  const [rfidMessage, setRfidMessage] = useState("");
const [rfidCard, setRfidCard] = useState<{
  uid: string;
  businessName: string;
  applicantId: string | null;
  registeredAt: string;
} | null>(() => {
  const savedCard = localStorage.getItem("educhain.activeRfidCard.v1");

  if (savedCard) {
    try {
      const card = JSON.parse(savedCard);

      if (
        typeof card.uid === "string" &&
        typeof card.businessName === "string"
      ) {
        return card;
      }
    } catch {
      localStorage.removeItem("educhain.activeRfidCard.v1");
    }
  }

  const card = location.state?.rfidCard;

  if (
    card &&
    typeof card.uid === "string" &&
    typeof card.businessName === "string"
  ) {
    return card;
  }

  return null;
});

  const activeApplicantId =
  rfidCard?.applicantId ||
  (rfidCard ? `rfid_${rfidCard.uid}` : null) ||
  (registration?.status === "approved"
    ? registration.applicantId
    : null);

const proposal =
  activeApplicantId &&
  storedProposal?.applicantId === activeApplicantId
    ? storedProposal
    : null;

const business =
  rfidCard?.businessName ||
  (registration?.status === "approved"
    ? registration.businessName
    : "UMKM");

    // Memuat proposal terbaru dari backend berdasarkan Applicant ID RFID.
useEffect(() => {
  const applicantId = rfidCard?.applicantId;

  if (!applicantId) return;

  let cancelled = false;

  const loadBackendProposal = async () => {
    try {
      const apiBase = (
        import.meta.env.VITE_API_BASE_URL ||
        `${window.location.protocol}//${window.location.hostname}:3001`
      ).replace(/\/+$/, "");

      const response = await fetch(
        `${apiBase}/api/proposals/${encodeURIComponent(applicantId)}`
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error || `Gagal mengambil proposal. HTTP ${response.status}`
        );
      }

      if (!Array.isArray(data?.proposals)) {
        throw new Error("Format data proposal dari backend tidak valid.");
      }

      const latest = data.proposals[0];

      // Tidak ada proposal untuk Applicant ID ini.
      if (!latest) {
        if (storedProposal?.applicantId === applicantId) {
          setProposal(null);
        }
        return;
      }

      // Validasi data proposal dari backend.
      if (
        typeof latest.id !== "string" ||
        latest.applicantId !== applicantId ||
        typeof latest.businessName !== "string" ||
        typeof latest.category !== "string" ||
        typeof latest.description !== "string" ||
        typeof latest.targetEth !== "number" ||
        !Array.isArray(latest.modules) ||
        typeof latest.submittedAt !== "string" ||
        !Number.isFinite(Date.parse(latest.submittedAt))
      ) {
        throw new Error("Data proposal dari backend tidak lengkap.");
      }

      if (cancelled) return;

      // Hindari penulisan ulang jika proposal yang sama sudah tersimpan.
      if (storedProposal?.id === latest.id) return;

      setProposal({
        id: latest.id,
        applicantId: latest.applicantId,
        businessName: latest.businessName,
        category: latest.category,
        description: latest.description,
        targetEth: latest.targetEth,
        modules: latest.modules,
        status: "submitted",
        submittedAt: Date.parse(latest.submittedAt),
        raisedEth: 0,
        investors: 0,
      });

      console.log("[EduChain] Proposal berhasil dimuat dari backend:", latest.id);
    } catch (error) {
      console.error("[EduChain] Gagal memuat proposal backend:", error);
    }
  };

  void loadBackendProposal();

  return () => {
    cancelled = true;
  };
}, [rfidCard?.applicantId]);

  const { address: connectedWalletAddress, chainId, isConnected } = useAccount();
  // Trust Score hanya memakai alamat wallet jika benar-benar terhubung ke Sepolia.
  const trustWalletAddress =
    isConnected && chainId === 11155111 ? connectedWalletAddress : undefined;
  const legalApplicantId =
  activeApplicantId ??
  (proposal?.id ? `proposal_${proposal.id}` : getOrCreateApplicantId());
useEffect(() => {
  console.log("[EduChain Debug] RFID aktif:", rfidCard);
  console.log("[EduChain Debug] Applicant ID aktif:", legalApplicantId);
}, [rfidCard, legalApplicantId]);

  const [legalStatus, setLegalStatus] = useState<LegalVerificationStatus>({
    status: "not_submitted",
  });
  const { status: eduStatus, cert: educationCert } =
  useCertification(legalApplicantId);

  const [activeModule, setActiveModule] = useState<
    (ModuleContent & { progress: number }) | null
  >(null);
  const [moduleOpen, setModuleOpen] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<QuizDef | null>(null);
  const quizResults = useQuizResults();
  const [completion, setCompletion] = useState<ModuleCompletion | null>(null);
  const [pendingCompletion, setPendingCompletion] = useState<ModuleCompletion | null>(null);

  // Trust Score v2 dari backend.
  const [trustV2, setTrustV2] = useState<TrustResult | null>(null);
  const [trustLoading, setTrustLoading] = useState(true);
  const [trustApiError, setTrustApiError] = useState<string | null>(null);
  // Counter untuk memaksa pemuatan ulang Trust Score meskipun status legalitas tetap sama.
  const [trustRefreshVersion, setTrustRefreshVersion] = useState(0);

  // State dan handler untuk mengedit proposal aktif.
  const [editOpen, setEditOpen] = useState(false);
  const [editBusinessName, setEditBusinessName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editTargetEth, setEditTargetEth] = useState("");
  const lookupRfidCard = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // UID harus diperlakukan sebagai string agar angka nol di depan tidak hilang.
    const uid = rfidUid.trim();

    if (!/^[a-zA-Z0-9]{1,64}$/.test(uid)) {
      setRfidCard(null);
      setRfidMessage("UID kartu tidak valid.");
      return;
    }

    setRfidLoading(true);
    setRfidMessage("");
    setRfidCard(null);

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
        setRfidMessage(
          data?.error || "Kartu RFID belum terdaftar."
        );
        return;
      }

      // Mendukung respons { card: {...} } maupun {...} secara langsung.
      const card = data?.card ?? data;

      if (
        !card ||
        typeof card.uid !== "string" ||
        typeof card.businessName !== "string"
      ) {
        setRfidMessage(
          "Respons backend tidak memiliki data kartu yang valid."
        );
        return;
      }

      const selectedCard = {
  uid: card.uid,
  businessName: card.businessName,
  applicantId:
    typeof card.applicantId === "string"
      ? card.applicantId
      : null,
  registeredAt:
    typeof card.registeredAt === "string"
      ? card.registeredAt
      : "",
};

setRfidCard(selectedCard);

localStorage.setItem(
  "educhain.activeRfidCard.v1",
  JSON.stringify(selectedCard)
);

      setRfidMessage("Kartu berhasil ditemukan.");
    } catch {
      setRfidMessage(
        "Tidak dapat menghubungi backend RFID. Pastikan backend berjalan di port 3001."
      );
    } finally {
      setRfidLoading(false);
    }
  };


  const openEditProposal = () => {
    if (!proposal) return;

    setEditBusinessName(proposal.businessName);
    setEditDescription(proposal.description);
    setEditCategory(proposal.category);
    setEditTargetEth(String(proposal.targetEth));
    setEditOpen(true);};
const saveEditedProposal = async (
  event: FormEvent<HTMLFormElement>,
) => {
  event.preventDefault();
console.log("[EDIT DEBUG] Tombol simpan dijalankan", {
  proposalId: proposal?.id,
  applicantId: proposal?.applicantId,
});
  if (!proposal) return;

  const businessName = editBusinessName.trim();
  const description = editDescription.trim();
  const category = editCategory.trim();
  const targetEth = Number(editTargetEth);

  // Validasi data sebelum dikirim ke backend.
  if (
    businessName.length < 3 ||
    businessName.length > 60 ||
    description.length < 30 ||
    description.length > 500 ||
    !category ||
    !Number.isFinite(targetEth) ||
    targetEth <= 0
  ) {
    window.alert(
      "Periksa kembali data proposal. Nama usaha harus 3–60 karakter, deskripsi 30–500 karakter, kategori wajib diisi, dan target dana harus lebih dari 0 ETH.",
    );
    return;
  }

  if (!proposal.id || !proposal.applicantId) {
    window.alert(
      "ID proposal atau Applicant ID tidak ditemukan. Proposal tidak dapat diperbarui.",
    );
    return;
  }

  try {
    const apiBaseUrl = (
      import.meta.env.VITE_API_BASE_URL ||
      `${window.location.protocol}//${window.location.hostname}:3001`
).replace(/\/$/, "");
console.log("[EDIT DEBUG] Mengirim PUT ke:",
  `${apiBaseUrl}/api/proposals/${encodeURIComponent(proposal.id)}`
);
    const response = await fetch(
      `${apiBaseUrl}/api/proposals/${encodeURIComponent(proposal.id)}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          applicantId: proposal.applicantId,
          businessName,
          category,
          description,
          targetEth,
          modules: proposal.modules,
        }),
      },
    );

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.error ||
          result.message ||
          `Gagal memperbarui proposal (HTTP ${response.status}).`,
      );
    }

    const saved = result.proposal;

    if (
      result.success !== true ||
      !saved ||
      saved.id !== proposal.id ||
      saved.applicantId !== proposal.applicantId
    ) {
      throw new Error(
        "Respons backend tidak valid. Perubahan belum dapat diterapkan.",
      );
    }

    // Perbarui tampilan berdasarkan data yang dikembalikan backend.
    setProposal({
      ...proposal,
      id: saved.id,
      applicantId: saved.applicantId,
      businessName: saved.businessName,
      category: saved.category,
      description: saved.description,
      targetEth: saved.targetEth,
      modules: saved.modules,
    });

    setEditOpen(false);

    window.alert(
      "Proposal berhasil diperbarui dan disimpan di backend.",
    );
  } catch (error) {
    console.error("Gagal memperbarui proposal:", error);

    window.alert(
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan saat memperbarui proposal.",
    );
  }
};


  // Tampilkan status selesai jika kuis lulus atau sertifikatnya sudah tersimpan.
  // Reset hasil kuis untuk proposal baru tidak menghapus status sertifikasi.
  const courses = baseCourses.map((c) => {
    const certified =
      c.quizId === "finance"
        ? !!eduStatus.finance
        : c.quizId === "marketing"
          ? !!eduStatus.marketing
          : false;

    const passed = c.quizId
      ? certified || !!quizResults[c.quizId]?.passed
      : false;

    return passed
      ? { ...c, progress: 100, status: "Selesai · NFT" }
      : c;
  });
  const submittedDate = proposal
    ? new Date(proposal.submittedAt).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  const stats = buildStats(proposal);

  const financePassed =
  !!educationCert?.finance || !!eduStatus.finance ||
  !!quizResults.finance?.passed;

const marketingPassed =
  !!educationCert?.marketing || !!eduStatus.marketing ||
  !!quizResults.marketing?.passed;

  // Minta Trust Score v2 kepada backend setiap data terkait berubah.
  useEffect(() => {
    let cancelled = false;

    const loadTrustScore = async () => {
      setTrustLoading(true);
      setTrustApiError(null);

      try {
        const trustInput = {
          applicantId: legalApplicantId,
          education: {
            financePassed,
            marketingPassed,
          },

          proposal: {
            description: proposal?.description ?? "",
            category: proposal?.category ?? "",
            targetEth: proposal?.targetEth ?? 0,
          },

          // Backend mengabaikan boolean dari browser dan membaca hasil review tersimpan.
          legalVerified: false,

          // Belum ada data laporan milestone terverifikasi yang disambungkan.
          milestoneReports: [],

          // Nilai pendanaan dan jumlah investor mengikuti data proposal aplikasi.
          // Jika proposal berasal dari simulasi, nilai ini juga merupakan data demo.
          funding: {
            raisedEth: proposal?.raisedEth ?? 0,
            investorCount: proposal?.investors ?? 0,
          },

          // Backend mengambil jumlah transaksi sukses dari Blockscout Sepolia
          // berdasarkan alamat wallet yang benar-benar terhubung.
          // Nilai confirmedTransactions dari frontend tidak dipakai sebagai sumber skor.
          wallet: {
            ...(trustWalletAddress ? { address: trustWalletAddress } : {}),
            confirmedTransactions: 0,
          },
        } as Parameters<typeof fetchTrustScore>[0] & { applicantId: string };

        const result = await fetchTrustScore(trustInput);

        if (!cancelled) {
          setTrustV2(result);
        }
      } catch (error) {
        if (!cancelled) {
          setTrustV2(null);
          setTrustApiError(
            error instanceof Error
              ? error.message
              : "Tidak dapat mengambil Trust Score dari backend."
          );
        }
      } finally {
        if (!cancelled) {
          setTrustLoading(false);
        }
      }
    };

    void loadTrustScore();

    return () => {
      cancelled = true;
    };
  }, [
    proposal,
    financePassed,
    marketingPassed,
    legalApplicantId,
    legalStatus.status,
    trustRefreshVersion,
    trustWalletAddress,
  ]);

// Tunggu sampai status pendaftaran selesai diperiksa.
if (registrationLoading) {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <p>Memeriksa status pendaftaran UMKM...</p>
    </div>
  );
}

// Jika identitas pendaftaran tidak ditemukan.
if (!registration) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h2 className="text-xl font-bold">Pendaftaran UMKM tidak ditemukan</h2>
      <p>{registrationError || "Silakan lakukan pendaftaran UMKM terlebih dahulu."}</p>
      <Link to="/register" className="text-primary underline">
        Daftar UMKM
      </Link>
    </div>
  );
}

// Jika pendaftaran masih menunggu persetujuan admin.
if (registration.status === "pending") {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h2 className="text-xl font-bold">Pendaftaran Sedang Diperiksa</h2>
      <p>
        Pendaftaran {registration.businessName} masih menunggu persetujuan admin.
      </p>
    </div>
  );
}

// Jika pendaftaran ditolak admin.
if (registration.status === "rejected") {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h2 className="text-xl font-bold">Pendaftaran Ditolak</h2>
      <p>{registration.reviewerNote || "Silakan hubungi admin untuk informasi lebih lanjut."}</p>
    </div>
  );
}

  return (
    <div className="min-h-screen relative">
      {/* Header */}
      <header className="sticky top-0 z-40 glass border-b border-border">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
          <Link
  to="/home"
  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
>
  <ArrowLeft className="h-4 w-4" />
  <span className="hidden sm:inline">Home</span>
</Link>

            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-primary-glow grid place-items-center">
                <Link2
                  className="h-4 w-4 text-primary-foreground"
                  strokeWidth={2.5}
                />
              </div>

              <div className="font-display font-bold leading-none">
                EduChain<span className="text-gradient-mint"> UMKM</span>
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 glass rounded-xl px-3 py-2 flex-1 max-w-sm">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              className="bg-transparent outline-none text-sm flex-1"
              placeholder="Cari proposal, kursus..."
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              className="h-9 w-9 rounded-lg glass grid place-items-center hover:border-primary/40 transition-colors"
              aria-label="Notifikasi"
            >
              <Bell className="h-4 w-4" />
            </button>

            <button
              className="h-9 w-9 rounded-lg glass grid place-items-center hover:border-primary/40 transition-colors"
              aria-label="Pengaturan"
            >
              <Settings className="h-4 w-4" />
            </button>

            <div className="hidden sm:flex items-center gap-2 glass rounded-xl px-3 py-2">
              <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="font-mono text-xs">
                0x{business.slice(0, 4).toUpperCase().replace(/\s/g, "")}...
                {business.slice(-4).toUpperCase().replace(/\s/g, "")}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-10 space-y-8">
        {/* Welcome */}
        <motion.div
          {...fadeUp}
          className="flex flex-wrap items-end justify-between gap-6"
        >
          <div>
            <div className="font-mono text-xs text-primary uppercase tracking-wider mb-2">
              UMKM Dashboard
            </div>

            <h1 className="font-display font-bold text-4xl md:text-5xl">
              Halo, <span className="text-gradient-mint">{business}</span>
            </h1>

            <p className="text-muted-foreground mt-2">
              Pantau funding, edukasi, dan transaksi on-chain Anda.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <CertStatusBadge />

              {trustV2 && <TrustInline result={trustV2} />}

              {trustLoading && (
                <span className="text-xs text-muted-foreground">
                  Menghitung Trust Score v2...
                </span>
              )}

              {!trustLoading && trustApiError && (
                <span className="text-xs text-destructive">
                  Trust Score belum tersedia karena backend tidak merespons.
                </span>
              )}
            </div>
          </div>

          <Link
            to="/proposal"
            onClick={() => {
              // Proposal baru wajib memiliki hasil kuis tersendiri.
              // Sertifikat lama tetap tersimpan di certStore.
              resetQuiz("finance");
              resetQuiz("marketing");
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary-glow px-5 py-3 font-semibold text-primary-foreground glow-mint hover:scale-105 transition-transform text-sm"
          >
            Buat Proposal Baru <ArrowUpRight className="h-4 w-4" />
          </Link>
        </motion.div>

        {/* Pemindai RFID UMKM */}
        <motion.section
          {...fadeUp}
          className="glass rounded-2xl border border-primary/30 p-6"
        >
          <div className="mb-4">
            <h2 className="font-display text-xl font-bold">
              Identifikasi UMKM dengan RFID
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tempelkan kartu RFID pada reader USB. Pastikan kolom di bawah
              aktif ketika kartu dipindai.
            </p>
          </div>

          <form
            onSubmit={lookupRfidCard}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={rfidUid}
              onChange={(event) => setRfidUid(event.target.value)}
              placeholder="Pindai kartu RFID di sini..."
              maxLength={64}
              autoComplete="off"
              className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-3 font-mono text-sm outline-none focus:border-primary"
              aria-label="UID kartu RFID"
            />

            <button
              type="submit"
              disabled={rfidLoading || !rfidUid.trim()}
              className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              {rfidLoading ? "Mencari..." : "Cari Kartu"}
            </button>
          </form>

          {rfidMessage && (
            <p
              role="status"
              className={`mt-4 text-sm ${
                rfidCard ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {rfidMessage}
            </p>
          )}
{rfidCard && (
  <div className="mt-4 rounded-xl border border-primary/30 bg-background/50 p-4">
    <p className="text-xs uppercase tracking-wider text-muted-foreground">
      Kartu RFID terhubung
    </p>

    <h3 className="mt-1 text-lg font-semibold">
      {rfidCard.businessName}
    </h3>

    <p className="mt-2 font-mono text-sm">
      UID: {rfidCard.uid}
    </p>

    <p className="mt-1 break-all text-xs text-muted-foreground">
      Applicant ID: {rfidCard.applicantId ?? "Belum ditautkan"}
    </p>

    <div className="mt-3 rounded-lg border border-primary/20 p-3">
      <p className="text-sm font-medium">
        Identitas kartu berhasil diverifikasi
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Profil UMKM dikenali melalui kartu RFID. Data proposal dan Trust
        Score harus menggunakan Applicant ID yang sama agar tidak tercampur
        dengan data UMKM lain.
      </p>
    </div>
  </div>
)}
</motion.section>


        {/* Live proposal banner */}
        {proposal && (
          <motion.div
            {...fadeUp}
            className="relative glass rounded-3xl p-6 md:p-8 overflow-hidden border-primary/40"
          >
            <div className="absolute -top-20 -right-20 h-60 w-60 rounded-full bg-primary/20 blur-3xl" />

            <div className="relative flex flex-wrap items-start gap-6 justify-between">
              <div className="flex-1 min-w-[260px]">
                <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 mb-3 text-xs font-mono uppercase tracking-wider text-primary">
                  <Sparkles className="h-3 w-3" />
                  {proposal.status === "submitted"
  ? `Proposal diajukan · ${proposal.category}`
  : `Proposal aktif · ${proposal.category}`}
                </div>

                <h2 className="font-display font-bold text-2xl md:text-3xl mb-2">
                  {proposal.businessName}
                </h2>

                <p className="text-sm text-muted-foreground max-w-xl">
                  {proposal.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {proposal.modules.map((id) => {
                    const m = AVAILABLE_MODULES.find((x) => x.id === id);

                    return m ? (
                      <span
                        key={id}
                        className="text-xs font-mono px-2.5 py-1 rounded-md bg-secondary text-foreground/80"
                      >
                        {m.title}
                      </span>
                    ) : null;
                  })}
                </div>
              </div>

              <div className="text-right">
                <div className="font-mono text-xs text-muted-foreground mb-1">
                  Target / Terkumpul
                </div>

                <div className="font-display font-bold text-3xl text-gradient-mint">
                  {proposal.raisedEth} / {proposal.targetEth}{" "}
                  <span className="text-base text-muted-foreground">ETH</span>
                </div>

                <div className="text-xs text-muted-foreground font-mono mt-1">
                  {proposal.status === "submitted"
  ? `${proposal.investors} investor · diajukan ${submittedDate}`
  : `${proposal.investors} investor · live sejak ${submittedDate}`}
                </div>

                <div className="mt-3 h-2 rounded-full bg-secondary overflow-hidden w-full md:w-72 ml-auto">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-primary-glow rounded-full transition-all"
                    style={{
                      width: `${
                        proposal.targetEth > 0
                          ? Math.min(
                              100,
                              (proposal.raisedEth / proposal.targetEth) * 100
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={openEditProposal}
                    className="inline-flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors font-mono"
                  >
                    <Pencil className="h-3 w-3" /> Edit Proposal
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {!proposal && (
          <motion.div
            {...fadeUp}
            className="glass rounded-3xl p-8 text-center border-dashed border-2"
          >
            <Rocket className="h-10 w-10 text-primary mx-auto mb-3" />

            <h2 className="font-display font-bold text-xl mb-2">
              Belum ada proposal aktif
            </h2>

            <p className="text-sm text-muted-foreground mb-5">
              Coba simulasi pengajuan pendanaan di halaman demo.
            </p>

            <Link
             to="/home#demo"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary-glow px-5 py-2.5 text-sm font-semibold text-primary-foreground glow-mint hover:scale-105 transition-transform"
            >
              Mulai simulasi <ArrowUpRight className="h-4 w-4" />
            </Link>
          </motion.div>
        )}

        {/* Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              {...fadeUp}
              transition={{ delay: i * 0.05 }}
              className="glass rounded-2xl p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div
                  className={`h-10 w-10 rounded-xl grid place-items-center ${
                    s.accent === "primary" ? "bg-primary/10" : "bg-accent/10"
                  }`}
                >
                  <s.icon
                    className={`h-5 w-5 ${
                      s.accent === "primary" ? "text-primary" : "text-accent"
                    }`}
                    strokeWidth={1.8}
                  />
                </div>

                <span
                  className={`text-xs font-mono ${
                    s.accent === "primary" ? "text-primary" : "text-accent"
                  }`}
                >
                  {s.change}
                </span>
              </div>

              <div className="font-display font-bold text-3xl">{s.value}</div>
              <div className="text-sm text-muted-foreground mt-1">{s.label}</div>
            </motion.div>
          ))}
        </div>

        {/* Trust Score v2 */}
        <div className="grid lg:grid-cols-3 gap-6">
          <motion.div
            {...fadeUp}
            transition={{ delay: 0.08 }}
            className="lg:col-span-3"
          >
            {trustLoading && (
              <div className="glass rounded-3xl p-7">
                <h2 className="font-display font-bold text-2xl mb-2">
                  Trust Score Proposal
                </h2>
                <p className="text-sm text-muted-foreground">
                  Menghubungkan ke backend dan menghitung Trust Score v2...
                </p>
              </div>
            )}

            {!trustLoading && trustV2 && (
              <>
                <TrustScoreCard
                  result={trustV2}
                  title="Trust Score v2 Proposal"
                />

                <div className="mt-6 space-y-6">
                  <BusinessLegalVerification
                    applicantId={legalApplicantId}
                    onStatusChange={setLegalStatus}
                    onRefreshTrustScore={() =>
                      setTrustRefreshVersion((version) => version + 1)
                    }
                  />
                  <MilestoneReports
                    applicantId={legalApplicantId}
                    onRefreshTrustScore={() =>
                      setTrustRefreshVersion((version) => version + 1)
                    }
                  />
                </div>

                <p className="mt-3 text-xs text-muted-foreground">
                  Skor dihitung oleh backend EduChain. Data funding berasal dari aplikasi demo. Legalitas dan laporan milestone perlu diperiksa manual oleh admin. Riwayat transaksi dibaca dari Blockscout Sepolia jika wallet terhubung ke jaringan Sepolia; koneksi wallet saja tidak membuktikan kepemilikan usaha.
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {trustWalletAddress
                    ? `Wallet Sepolia terhubung: ${trustWalletAddress.slice(0, 6)}…${trustWalletAddress.slice(-4)}.`
                    : "Wallet belum terhubung ke Sepolia. Hubungkan wallet pada jaringan Sepolia Testnet agar backend dapat memeriksa riwayat transaksinya."}
                </p>

                {/* Trust Score On-Chain */}
                <div className="mt-8">
                  <TrustRegistryPanel result={trustV2} />
                </div>
              </>
            )}

            {!trustLoading && trustApiError && (
              <div className="glass rounded-3xl p-7 border border-destructive/30">
                <h2 className="font-display font-bold text-2xl mb-2">
                  Trust Score v2 belum tersedia
                </h2>

                <p className="text-sm text-muted-foreground mb-3">
                  Pastikan backend berjalan di port 3001, lalu muat ulang
                  halaman dashboard.
                </p>

                <p className="text-xs text-destructive break-words">
                  Detail: {trustApiError}
                </p>

                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                >
                  Coba lagi
                </button>
              </div>
            )}
          </motion.div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <BlockchainEscrowPanel />
          {/* Funding Progress - data demo */}
          <motion.div
            {...fadeUp}
            transition={{ delay: 0.1 }}
            className="lg:col-span-2 glass rounded-3xl p-7"
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-display font-bold text-2xl">
                  Funding Aktif
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Proyek demo: Ekspansi Roastery Bali
                </p>
              </div>

              <div className="text-right">
                <div className="font-display font-bold text-2xl text-gradient-mint">
                  55 / 55 ETH
                </div>
                <div className="text-xs text-muted-foreground font-mono">
                  100% terkumpul · 127 investor
                </div>
              </div>
            </div>

            <div className="h-2 rounded-full bg-secondary overflow-hidden mb-8">
              <div
                className="h-full bg-gradient-to-r from-primary to-primary-glow rounded-full"
                style={{ width: "100%" }}
              />
            </div>

            <div className="space-y-3">
              {milestones.map((m, i) => (
                <div
                  key={m.name}
                  className="flex items-center gap-4 p-4 rounded-xl bg-background/40 border border-border"
                >
                  <div
                    className={`h-9 w-9 rounded-lg grid place-items-center shrink-0 ${
                      m.status === "done"
                        ? "bg-primary/15 text-primary"
                        : m.status === "active"
                          ? "bg-accent/15 text-accent"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {m.status === "done" ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : m.status === "active" ? (
                      <Activity className="h-5 w-5 animate-pulse" />
                    ) : (
                      <Clock className="h-5 w-5" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">
                      Milestone {i + 1}: {m.name}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono mt-0.5">
                      {m.date}
                    </div>
                  </div>

                  <div className="font-mono text-sm text-right">{m.amount}</div>
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs text-muted-foreground">
              Data funding dan milestone pada bagian ini adalah contoh tampilan,
              bukan bukti transaksi on-chain.
            </p>
          </motion.div>

          {/* Reputation demo */}
          <motion.div
            {...fadeUp}
            transition={{ delay: 0.15 }}
            className="glass rounded-3xl p-7"
          >
            <h2 className="font-display font-bold text-2xl mb-2">
              Reputasi Demo
            </h2>

            <p className="text-xs text-muted-foreground mb-6">
              Ilustrasi statis, bukan Trust Score v2.
            </p>

            <div className="relative aspect-square max-w-[200px] mx-auto mb-6">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke="hsl(var(--secondary))"
                  strokeWidth="8"
                  fill="none"
                />

                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke="hsl(var(--primary))"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={`${2 * Math.PI * 42}`}
                  strokeDashoffset={`${2 * Math.PI * 42 * (1 - 0.94)}`}
                  strokeLinecap="round"
                  style={{
                    filter: "drop-shadow(0 0 8px hsl(var(--primary)))",
                  }}
                />
              </svg>

              <div className="absolute inset-0 grid place-items-center">
                <div className="text-center">
                  <div className="font-display font-bold text-4xl text-gradient-mint">
                    94
                  </div>
                  <div className="text-xs text-muted-foreground font-mono">
                    / 100
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {[
                { l: "Transparansi", v: 98 },
                { l: "Penyelesaian milestone", v: 92 },
                { l: "Edukasi diselesaikan", v: 88 },
              ].map((r) => (
                <div key={r.l}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-muted-foreground">{r.l}</span>
                    <span className="font-mono">{r.v}</span>
                  </div>

                  <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary to-primary-glow rounded-full"
                      style={{ width: `${r.v}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Courses */}
          <motion.div
            {...fadeUp}
            transition={{ delay: 0.2 }}
            className="lg:col-span-2 glass rounded-3xl p-7"
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-display font-bold text-2xl">
                  Modul Edukasi
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Selesaikan untuk membuka funding berikutnya
                </p>
              </div>

              <GraduationCap className="h-6 w-6 text-primary" />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {courses.map((c) => (
                <motion.button
                  key={c.title}
                  type="button"
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    const content = getModuleContent(c.title);
                    if (!content) return;

                    setActiveModule({
                      ...content,
                      progress: c.progress,
                    });
                    setModuleOpen(true);
                  }}
                  aria-label={`Buka detail modul ${c.title}`}
                  className="text-left w-full rounded-2xl bg-background/40 border border-border p-5 hover:border-primary/40 transition-colors group cursor-pointer"
                >
                  <div className="flex items-start justify-between mb-4">
                    <PlayCircle
                      className="h-8 w-8 text-primary group-hover:scale-110 transition-transform"
                      strokeWidth={1.5}
                    />

                    <span
                      className={`text-xs font-mono px-2 py-1 rounded-md ${
                        c.progress === 100
                          ? "bg-primary/15 text-primary"
                          : c.progress > 0
                            ? "bg-accent/15 text-accent"
                            : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>

                  <h3 className="font-display font-semibold mb-3 leading-snug">
                    {c.title}
                  </h3>

                  <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary to-primary-glow rounded-full transition-all"
                      style={{ width: `${c.progress}%` }}
                    />
                  </div>

                  <div className="text-xs text-muted-foreground font-mono mt-2">
                    {c.progress}% complete
                  </div>
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Transactions demo */}
          <motion.div
            {...fadeUp}
            transition={{ delay: 0.25 }}
            className="glass rounded-3xl p-7"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display font-bold text-2xl">
                Aktivitas Transaksi (Data Demo)
              </h2>
              <BarChart3 className="h-6 w-6 text-accent" />
            </div>

            <div className="space-y-3">
              {txs.map((t) => (
                <div
                  key={t.hash}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-background/40 transition-colors"
                >
                  <div
                    className={`h-9 w-9 rounded-lg grid place-items-center shrink-0 ${
                      t.positive
                        ? "bg-primary/10 text-primary"
                        : "bg-accent/10 text-accent"
                    }`}
                  >
                    <TrendingUp
                      className={`h-4 w-4 ${
                        !t.positive ? "rotate-180" : ""
                      }`}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{t.type}</div>
                    <div className="text-xs text-muted-foreground font-mono">
                      {t.hash} · {t.time}
                    </div>
                  </div>

                  <div
                    className={`font-mono text-sm shrink-0 ${
                      t.positive ? "text-primary" : "text-accent"
                    }`}
                  >
                    {t.amount}
                  </div>
                </div>
              ))}
            </div>

            <p className="w-full mt-5 rounded-xl border border-border bg-background/40 py-3 px-4 text-center text-xs text-muted-foreground">
              Data transaksi di atas merupakan contoh tampilan, bukan riwayat
              transaksi on-chain.
            </p>
          </motion.div>
        </div>

        {/* Certification */}
        <motion.div
          {...fadeUp}
          transition={{ delay: 0.3 }}
          className="grid lg:grid-cols-3 gap-6"
        >
          <div className="lg:col-span-2">
            <CertificationCard
  defaultName={business}
  applicantId={activeApplicantId ?? undefined}
/>
          </div>

          <div className="glass rounded-3xl p-7 flex flex-col justify-center">
            <Award className="h-9 w-9 text-primary mb-3" />

            <h3 className="font-display font-bold text-xl mb-2">
              Sertifikasi On-Chain
            </h3>

            <p className="text-sm text-muted-foreground leading-relaxed">
              Selesaikan modul Keuangan & Pemasaran beserta kuisnya (min. 70%)
              untuk mendapatkan badge{" "}
              <span className="text-foreground font-medium">
                Certified EduChain Entrepreneur
              </span>
              . Sertifikat tersimpan secara lokal dan tampil di proposal Anda.
            </p>
          </div>
        </motion.div>
      </main>

      <footer className="border-t border-border py-8 mt-12">
        <div className="container mx-auto px-6 text-center text-xs text-muted-foreground font-mono">
          Mode Demo — aktivitas blockchain belum diverifikasi pada bagian ini.
        </div>
      </footer>

      <ModuleDetailDialog
        module={activeModule}
        open={moduleOpen}
        onOpenChange={setModuleOpen}
        onStartLearning={() => setModuleOpen(false)}
        onTakeQuiz={(quizId) => {
          const q = getQuizById(quizId);
          setModuleOpen(false);
          if (q) setActiveQuiz(q);
        }}
      />

      <EducationQuiz
        quiz={activeQuiz}
        open={!!activeQuiz}
        onPassed={(r: QuizResult) => {
          const title =
            baseCourses.find((c) => c.quizId === r.quizId)?.title ??
            activeQuiz?.title ??
            "Modul Edukasi";

          setPendingCompletion({
            moduleTitle: title,
            score: r.score,
            xp: 100 + r.score * 2,
            certId: `NFT-EDU-${r.quizId.toUpperCase()}-${String(
              r.completedAt
            ).slice(-6)}`,
          });
        }}
        onOpenChange={(o) => {
          if (!o) {
            setActiveQuiz(null);

            if (pendingCompletion) {
              setCompletion(pendingCompletion);
              setPendingCompletion(null);
            }
          }
        }}
      />

      <ModuleCompletionDialog
        completion={completion}
        open={!!completion}
        onOpenChange={(o) => !o && setCompletion(null)}
      />

      {/* Dialog edit proposal aktif */}
      {editOpen && proposal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-proposal-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditOpen(false);
          }}
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-background p-6 shadow-2xl md:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="mb-2 font-mono text-xs uppercase tracking-wider text-primary">
                  EduChain UMKM
                </p>
                <h2
                  id="edit-proposal-title"
                  className="font-display text-2xl font-bold"
                >
                  Edit Proposal Usaha
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Perbarui informasi proposal aktif Anda. Perubahan akan disimpan pada data proposal aplikasi.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Tutup dialog edit"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={saveEditedProposal} className="space-y-5">
              <div>
                <label
                  htmlFor="edit-business-name"
                  className="mb-2 block text-sm font-medium"
                >
                  Nama Usaha <span className="text-destructive">*</span>
                </label>
                <input
                  id="edit-business-name"
                  type="text"
                  value={editBusinessName}
                  onChange={(event) => setEditBusinessName(event.target.value)}
                  minLength={3}
                  maxLength={60}
                  required
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-primary"
                  placeholder="Contoh: Kopi Nusantara"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  3–60 karakter.
                </p>
              </div>

              <div>
                <label
                  htmlFor="edit-proposal-description"
                  className="mb-2 block text-sm font-medium"
                >
                  Deskripsi Usaha <span className="text-destructive">*</span>
                </label>
                <textarea
                  id="edit-proposal-description"
                  value={editDescription}
                  onChange={(event) => setEditDescription(event.target.value)}
                  minLength={30}
                  maxLength={500}
                  required
                  rows={5}
                  className="w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-primary"
                  placeholder="Jelaskan usaha, kebutuhan dana, dan rencana pengembangannya..."
                />
                <div className="mt-1 flex justify-between gap-3 text-xs text-muted-foreground">
                  <span>30–500 karakter.</span>
                  <span>{editDescription.length}/500</span>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-proposal-category"
                    className="mb-2 block text-sm font-medium"
                  >
                    Kategori Usaha <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="edit-proposal-category"
                    type="text"
                    value={editCategory}
                    onChange={(event) => setEditCategory(event.target.value)}
                    required
                    maxLength={80}
                    className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-primary"
                    placeholder="Contoh: Kuliner"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-target-eth"
                    className="mb-2 block text-sm font-medium"
                  >
                    Target Pendanaan (ETH) <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="edit-target-eth"
                    type="number"
                    value={editTargetEth}
                    onChange={(event) => setEditTargetEth(event.target.value)}
                    min="0.000001"
                    step="any"
                    required
                    className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-primary"
                    placeholder="Contoh: 55"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-5 py-3 text-sm font-semibold transition-colors hover:bg-secondary"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary-glow px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.02]"
                >
                  <Save className="h-4 w-4" /> Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;