
// EduChain UMKM — Trust Score v2
// Bobot mengikuti proposal Hackathon USM Smart City Deeptech 2026.
// Mesin perhitungan murni; data belum diverifikasi secara independen.

export interface TrustScoreInput {
  education: {
    financePassed: boolean;
    marketingPassed: boolean;
  };

  proposal: {
    description: string;
    category: string;
    targetEth: number;
  };

  legalVerified: boolean;

  milestoneReports: {
    due: boolean;
    evidenceSubmitted: boolean;
    approved: boolean;
  }[];

  funding: {
    raisedEth: number;
    investorCount: number;
  };

  wallet: {
    confirmedTransactions: number;
  };
}

export type TrustFactorKey =
  | "education"
  | "completeness"
  | "legalVerification"
  | "milestoneCompliance"
  | "fundingActivity"
  | "walletHistory";

export interface TrustFactor {
  key: TrustFactorKey;
  label: string;
  score: number;
  max: number;
  detail: string;
  assessable: boolean;
}

export type TrustLevel = "Excellent" | "Good" | "Average" | "Low";

export interface TrustScoreResult {
  score: number;
  level: TrustLevel;
  factors: TrustFactor[];
}

const WEIGHTS = {
  education: 25,
  completeness: 15,
  legalVerification: 20,
  milestoneCompliance: 20,
  fundingActivity: 15,
  walletHistory: 5,
} as const;

const round = (value: number): number => Math.round(value);

const nonNegative = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, value) : 0;

const clamp01 = (value: number): number =>
  Math.min(1, Math.max(0, value));

export const levelOf = (score: number): TrustLevel => {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 50) return "Average";
  return "Low";
};

export const computeTrustScore = (
  input: TrustScoreInput,
): TrustScoreResult => {
  // 1. Penyelesaian edukasi — maksimal 25 poin.
  const passedModules = [
    input.education.financePassed,
    input.education.marketingPassed,
  ].filter(Boolean).length;

  const educationScore =
    passedModules === 2 ? 25 :
    passedModules === 1 ? 13 : 0;

  const educationDetail =
    passedModules === 2
      ? "Modul keuangan dan pemasaran telah lulus."
      : passedModules === 1
        ? "Satu modul wajib telah lulus; selesaikan modul lainnya."
        : "Kedua modul edukasi wajib belum lulus.";

  // 2. Kelengkapan proposal — maksimal 15 poin.
  const description = input.proposal.description.trim();

  const hasTarget =
    Number.isFinite(input.proposal.targetEth) &&
    input.proposal.targetEth > 0;

  const hasCategory = input.proposal.category.trim().length > 0;

  const descriptionScore =
  description.length >= 120 ? 7 :
  description.length >= 30 ? 4 : 0;

  const completenessScore =
    descriptionScore +
    (hasTarget ? 5 : 0) +
    (hasCategory ? 3 : 0);

  // 3. Verifikasi legalitas usaha — maksimal 20 poin.
  const legalScore = input.legalVerified ? 20 : 0;

  // 4. Kepatuhan milestone — maksimal 20 poin.
  // Jika belum ada data laporan, faktor belum dapat dinilai.
  // Jika data tersedia tetapi belum ada yang jatuh tempo,
  // faktor juga belum dapat dinilai.
  const dueReports = input.milestoneReports.filter((m) => m.due);

  const milestoneAssessable = dueReports.length > 0;

  const approvedReports = dueReports.filter(
    (m) => m.evidenceSubmitted && m.approved,
  ).length;

  const submittedPendingReports = dueReports.filter(
    (m) => m.evidenceSubmitted && !m.approved,
  ).length;

  const milestoneScore = milestoneAssessable
    ? round(
        (
          approvedReports +
          submittedPendingReports * 0.5
        ) / dueReports.length * WEIGHTS.milestoneCompliance,
      )
    : 0;

  const milestoneDetail = !milestoneAssessable
    ? "Belum dapat dinilai karena data milestone jatuh tempo belum tersedia."
    : `${approvedReports} dari ${dueReports.length} laporan jatuh tempo telah disetujui; ${submittedPendingReports} menunggu persetujuan.`;

  // 5. Aktivitas pendanaan — maksimal 15 poin.
  // Data funding bisa berasal dari aplikasi demo.
  const target = nonNegative(input.proposal.targetEth);
  const raised = nonNegative(input.funding.raisedEth);
  const investors = nonNegative(input.funding.investorCount);

  const fundingProgress =
    target > 0 ? clamp01(raised / target) : 0;

  const progressScore = round(9 * fundingProgress);
  const investorScore = round(6 * clamp01(investors / 80));
  const fundingScore = progressScore + investorScore;

  const fundingDetail =
    `Target terkumpul ${round(fundingProgress * 100)}%; ` +
    `${investors} investor tercatat.`;

  // 6. Riwayat wallet/on-chain — maksimal 5 poin.
  // Pastikan jumlah transaksi berasal dari sumber tepercaya.
  const transactionCount = Math.floor(
    nonNegative(input.wallet.confirmedTransactions),
  );

  const walletScore = round(
    5 * clamp01(transactionCount / 5),
  );

  const walletDetail =
    `${transactionCount} transaksi terkonfirmasi tercatat.`;

  const factors: TrustFactor[] = [
    {
      key: "education",
      label: "Penyelesaian Edukasi",
      score: educationScore,
      max: WEIGHTS.education,
      detail: educationDetail,
      assessable: true,
    },
    {
      key: "completeness",
      label: "Kelengkapan Proposal",
      score: completenessScore,
      max: WEIGHTS.completeness,
      detail: "Penilaian berdasarkan deskripsi, target dana, dan kategori.",
      assessable: true,
    },
    {
      key: "legalVerification",
      label: "Verifikasi Legalitas Usaha",
      score: legalScore,
      max: WEIGHTS.legalVerification,
      detail: input.legalVerified
        ? "Status legalitas ditandai terverifikasi."
        : "Legalitas usaha belum terverifikasi.",
      assessable: true,
    },
    {
      key: "milestoneCompliance",
      label: "Kepatuhan Laporan Milestone",
      score: milestoneScore,
      max: WEIGHTS.milestoneCompliance,
      detail: milestoneDetail,
      assessable: milestoneAssessable,
    },
    {
      key: "fundingActivity",
      label: "Aktivitas Pendanaan",
      score: fundingScore,
      max: WEIGHTS.fundingActivity,
      detail: fundingDetail,
      assessable: true,
    },
    {
      key: "walletHistory",
      label: "Riwayat Wallet/On-chain",
      score: walletScore,
      max: WEIGHTS.walletHistory,
      detail: walletDetail,
      assessable: true,
    },
  ];


  // Total dihitung dari poin komponen yang benar-benar diperoleh.
  // Faktor yang belum dapat dinilai tetap bernilai 0 dan tidak
  // mengubah bobot maksimum keseluruhan Trust Score.
  const earnedPoints = factors.reduce(
    (total, factor) => total + factor.score,
    0,
  );

  const score = Math.min(
    100,
    Math.max(0, round(earnedPoints)),
  );

  return {
    score,
    level: levelOf(score),
    factors,
  };
};
