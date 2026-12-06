import "dotenv/config";
import cors from "cors";
import express from "express";
import { z } from "zod";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { computeTrustScore } from "./trustScore.js";
import {
  createLoginLimiter,
  safeEqual,
  signSession,
  verifyPassword,
  verifySession,
} from "./adminAuth.js";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:8080",
  "http://192.168.1.3:8080",
  "http://192.168.18.57:8080",
  "http://192.168.0.118:8080",
  "http://192.168.1.14:8080",
  "http://10.25.25.164:8080",
  "http://192.168.0.128:8080",
  "http://192.168.1.10:8080",
  "http://192.168.20.98:8080",
];
const extraOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const permittedOrigins = [...new Set([...allowedOrigins, ...extraOrigins])];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || permittedOrigins.includes(origin)) return callback(null, true);
      console.warn(`Origin tidak diizinkan oleh CORS: ${origin}`);
      return callback(new Error(`Origin tidak diizinkan oleh CORS: ${origin}`));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-admin-key", "x-admin-token"],
    exposedHeaders: ["Retry-After"],
    optionsSuccessStatus: 204,
  }),
);
app.use(express.json({ limit: "100kb" }));

// Prototype storage: JSON file in the backend working directory.
// Do not use this as production storage for sensitive legal documents.

type LegalStatus = "pending" | "approved" | "rejected";

interface LegalVerificationHistoryEntry {
  businessName: string;
  status: LegalStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewerNote?: string;
  reviewedBy?: string;
}

interface LegalVerificationRecord {
  applicantId: string;
  businessName: string;
  nib: string;
  evidenceUrl?: string;
  status: LegalStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewerNote?: string;
  reviewedBy?: string;
  history?: LegalVerificationHistoryEntry[];
}

const dataDir = process.env.DATA_DIR || join(process.cwd(), "data");
const dataFile = join(dataDir, "legal-verifications.json");

let legalRecords: Record<string, LegalVerificationRecord> = {};

try {
  if (existsSync(dataFile)) {
    const parsed: unknown = JSON.parse(readFileSync(dataFile, "utf8"));

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      legalRecords = parsed as Record<string, LegalVerificationRecord>;
    }
  }
} catch (error) {
  console.error(
    "Data legal verification gagal dibaca; memulai dengan data kosong.",
    error
  );
}

function persistLegalRecords() {
  mkdirSync(dataDir, { recursive: true });

  const tempFile = `${dataFile}.tmp`;

  writeFileSync(tempFile, JSON.stringify(legalRecords, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });

  renameSync(tempFile, dataFile);
}



// Milestone reports are stored separately from legal-verification records.
type MilestoneReviewStatus = "pending" | "approved" | "rejected";
interface MilestoneReportRecord {
  id: string;
  applicantId: string;
  title: string;
  dueDate: string;
  description: string;
  evidenceUrl: string;
  status: MilestoneReviewStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewerNote?: string;
  reviewedBy?: string;
}

const milestoneDataFile = join(dataDir, "milestone-reports.json");
let milestoneRecords: Record<string, MilestoneReportRecord> = {};
try {
  if (existsSync(milestoneDataFile)) {
    const parsed: unknown = JSON.parse(readFileSync(milestoneDataFile, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      milestoneRecords = parsed as Record<string, MilestoneReportRecord>;
    }
  }
} catch (error) {
  console.error("Data laporan milestone gagal dibaca; memulai dengan data kosong.", error);
}

function persistMilestoneRecords() {
  mkdirSync(dataDir, { recursive: true });
  const tempFile = `${milestoneDataFile}.tmp`;
  writeFileSync(tempFile, JSON.stringify(milestoneRecords, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
  renameSync(tempFile, milestoneDataFile);
}

// ---------------------------------------------------------------------------
// Education Quiz Results
// ---------------------------------------------------------------------------

type RequiredQuizId = "finance" | "marketing";

interface EducationResultRecord {
  applicantId: string;
  quizId: RequiredQuizId;
  score: number;
  correctCount: number;
  total: number;
  passed: boolean;
  attempts: number;
  completedAt: string;
}

const educationDataFile = join(dataDir, "education-results.json");

let educationResults: Record<string, EducationResultRecord> = {};

try {
  if (existsSync(educationDataFile)) {
    const parsed: unknown = JSON.parse(
      readFileSync(educationDataFile, "utf8"),
    );

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      educationResults = parsed as Record<string, EducationResultRecord>;
    }
  }
} catch (error) {
  console.error("Gagal membaca hasil edukasi:", error);
}

function persistEducationResults() {
  mkdirSync(dataDir, { recursive: true });

  const tempFile = `${educationDataFile}.tmp`;

  writeFileSync(tempFile, JSON.stringify(educationResults, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });

  renameSync(tempFile, educationDataFile);
}

const applicantIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(150)
  .regex(/^[a-zA-Z0-9_-]+$/, {
    message: "Applicant ID hanya boleh berisi huruf, angka, tanda hubung, dan garis bawah.",
  });


// Kunci jawaban kuis wajib disimpan di backend.
const REQUIRED_QUIZ_ANSWERS: Record<RequiredQuizId, number[]> = {
  finance: [1, 0, 2, 1, 2],
  marketing: [1, 1, 0, 2, 1],
};

const EDUCATION_PASSING_SCORE = 70;

const proposalSubmissionSchema = z.object({
  applicantId: applicantIdSchema,
  businessName: z.string().trim().min(3).max(60),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().min(30).max(500),
  targetEth: z.number().finite().positive(),
  modules: z.array(z.string().trim().min(1).max(50)).min(1).max(20),
});

// ---------------------------------------------------------------------------
// Proposal Storage
// ---------------------------------------------------------------------------

interface ProposalRecord {
  id: string;
  applicantId: string;
  businessName: string;
  category: string;
  description: string;
  targetEth: number;
  modules: string[];
  status: "submitted";
  submittedAt: string;
}

const proposalDataFile = join(dataDir, "proposals.json");

let proposalRecords: Record<string, ProposalRecord> = {};

try {
  if (existsSync(proposalDataFile)) {
    const parsed: unknown = JSON.parse(
      readFileSync(proposalDataFile, "utf8"),
    );

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      proposalRecords = parsed as Record<string, ProposalRecord>;
    }
  }
} catch (error) {
  console.error("Gagal membaca data proposal:", error);
}

function persistProposalRecords() {
  mkdirSync(dataDir, { recursive: true });

  const tempFile = `${proposalDataFile}.tmp`;

  writeFileSync(tempFile, JSON.stringify(proposalRecords, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });

  renameSync(tempFile, proposalDataFile);
}


// ---------------------------------------------------------------------------
// UMKM Registration Storage
// ---------------------------------------------------------------------------

type RegistrationStatus = "pending" | "approved" | "rejected";

interface UmkmRegistrationRecord {
  applicantId: string;
  businessName: string;
  ownerName: string;
  phone: string;
  address: string;
  category: string;
  description: string;
  status: RegistrationStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewerNote?: string;
  reviewedBy?: string;
}

const registrationDataFile = join(dataDir, "umkm-registrations.json");

let registrationRecords: Record<string, UmkmRegistrationRecord> = {};

try {
  if (existsSync(registrationDataFile)) {
    const parsed: unknown = JSON.parse(
      readFileSync(registrationDataFile, "utf8"),
    );

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      registrationRecords = parsed as Record<string, UmkmRegistrationRecord>;
    }
  }
} catch (error) {
  console.error("Gagal membaca data pendaftaran UMKM:", error);
}

function persistRegistrationRecords() {
  mkdirSync(dataDir, { recursive: true });

  const tempFile = `${registrationDataFile}.tmp`;

  writeFileSync(tempFile, JSON.stringify(registrationRecords, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });

  renameSync(tempFile, registrationDataFile);
}

const registrationSchema = z.object({
  businessName: z.string().trim().min(3).max(100),
  ownerName: z.string().trim().min(3).max(100),
  phone: z.string().trim().min(8).max(20).regex(/^[0-9+\-\s()]+$/),
  address: z.string().trim().min(5).max(250),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().min(30).max(500),
});


const trustScoreSchema = z.object({
  // Generated in the browser for this prototype. Replace with the authenticated user ID in production.
  applicantId: applicantIdSchema.optional(),
  education: z.object({
    financePassed: z.boolean(),
    marketingPassed: z.boolean(),
  }),
  proposal: z.object({
    description: z.string().max(500),
    category: z.string().max(100),
    targetEth: z.number().finite().nonnegative(),
  }),
  // Kept for compatibility with existing frontend payloads. The backend deliberately ignores this value.
  legalVerified: z.boolean(),
  milestoneReports: z.array(z.object({
    due: z.boolean(),
    evidenceSubmitted: z.boolean(),
    approved: z.boolean(),
  })).max(100),
  funding: z.object({
    raisedEth: z.number().finite().nonnegative(),
    investorCount: z.number().int().nonnegative(),
  }),
  wallet: z.object({
    address: z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional(),
    confirmedTransactions: z.number().int().nonnegative().optional(),
  }),
});

// z.string().url() menerima skema apa saja (mis. javascript:), jadi batasi ke http/https.
const evidenceUrlSchema = z
  .string()
  .trim()
  .url()
  .max(1000)
  .refine((value) => /^https?:\/\//i.test(value), "URL bukti harus diawali http:// atau https://");

const legalApplicationSchema = z.object({
  applicantId: applicantIdSchema,
  businessName: z.string().trim().min(3).max(100),
  nib: z.string().trim().min(5).max(30),
  evidenceUrl: z.union([evidenceUrlSchema, z.literal("")]).optional(),
});

// Setuju: catatan opsional. Tolak: catatan wajib agar UMKM tahu alasannya.
const reviewSchema = z
  .object({
    status: z.enum(["approved", "rejected"], {
      errorMap: () => ({ message: "Status pemeriksaan harus approved atau rejected." }),
    }),
    reviewerNote: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
  })
  .refine((value) => value.status === "approved" || (value.reviewerNote ?? "").length >= 5, {
    message: "Catatan wajib diisi (minimal 5 karakter) saat menolak.",
    path: ["reviewerNote"],
  });

function reviewErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Data pemeriksaan tidak valid.";
}

const statusFilterSchema = z.enum(["pending", "approved", "rejected", "all"]);

/** Tanpa parameter = pending. Nilai tak dikenal = null (ditolak 400). */
function parseStatusFilter(value: unknown): z.infer<typeof statusFilterSchema> | null {
  if (value === undefined) return "pending";
  const parsed = statusFilterSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

const milestoneApplicationSchema = z.object({
  applicantId: applicantIdSchema,
  title: z.string().trim().min(3).max(100),
  // Local calendar date in YYYY-MM-DD format.
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().trim().min(10).max(500),
  evidenceUrl: evidenceUrlSchema,
});

function dueDateReached(dueDate: string): boolean {
  // Tanggal jatuh tempo menggunakan pukul 12.00 WIB (UTC+7),
  // sesuai waktu yang ditampilkan pada Dashboard EduChain.
  const dueAt = new Date(`${dueDate}T12:00:00+07:00`).getTime();

  return Number.isFinite(dueAt) && dueAt <= Date.now();
}

function milestoneRecordsForScore(applicantId: string) {
  return Object.values(milestoneRecords)
    .filter((record) => record.applicantId === applicantId)
    .map((record) => ({
      due: dueDateReached(record.dueDate),
      // Pending or approved reports count as submitted evidence. Rejected reports do not.
      evidenceSubmitted: record.status === "pending" || record.status === "approved",
      approved: record.status === "approved",
    }));
}

function publicLegalRecord(record?: LegalVerificationRecord) {
  if (!record) {
    return {
      status: "not_submitted" as const,
      history: [],
    };
  }

  // NIB dan URL bukti dokumen tidak dikirim ke endpoint pemohon.
  return {
    status: record.status,
    businessName: record.businessName,
    submittedAt: record.submittedAt,
    reviewedAt: record.reviewedAt ?? null,
    reviewerNote: record.reviewerNote ?? "",
    history: (record.history ?? []).map((entry) => ({
      businessName: entry.businessName,
      status: entry.status,
      submittedAt: entry.submittedAt,
      reviewedAt: entry.reviewedAt ?? null,
      reviewerNote: entry.reviewerNote ?? "",
    })),
  };
}

// ---------------------------------------------------------------------------
// Autentikasi admin
// ---------------------------------------------------------------------------
// Login: username + password (hash scrypt di env) → token sesi bertanda tangan.
// Frontend hanya menyimpan token sesi; tidak ada kunci admin di sisi browser.
// x-admin-key (LEGAL_REVIEW_KEY) tetap diterima khusus untuk skrip/curl.
const ADMIN_SESSION_TTL_MS = (Number(process.env.ADMIN_SESSION_TTL_MINUTES) || 120) * 60_000;
const loginLimiter = createLoginLimiter({ max: 5, windowMs: 15 * 60_000 });

interface AdminIdentity {
  name: string;
  expiresAt?: number;
}

function adminConfig() {
  const username = process.env.ADMIN_USERNAME?.trim();
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  const sessionSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!username || !passwordHash || !sessionSecret || sessionSecret.length < 32) return null;
  return { username, passwordHash, sessionSecret };
}

function clientKey(req: express.Request): string {
  return req.ip ?? "unknown";
}

function rejectIfLimited(req: express.Request, res: express.Response): boolean {
  const limit = loginLimiter.check(clientKey(req));
  if (!limit.blocked) return false;
  res.setHeader("Retry-After", String(limit.retryAfterSec));
  res.status(429).json({ error: "Terlalu banyak percobaan gagal. Coba lagi beberapa menit lagi." });
  return true;
}

function requireAdmin(req: express.Request, res: express.Response): AdminIdentity | null {
  const authorization = req.header("authorization");

  if (authorization?.startsWith("Bearer ")) {
    const config = adminConfig();
    const session = config ? verifySession(authorization.slice(7).trim(), config.sessionSecret) : null;
    if (session) return { name: session.sub, expiresAt: session.exp };
    res.status(401).json({ error: "Sesi admin tidak valid atau sudah berakhir. Silakan login ulang." });
    return null;
  }

  const scriptKey = req.header("x-admin-key");
  if (scriptKey !== undefined) {
    if (rejectIfLimited(req, res)) return null;
    const expected = process.env.LEGAL_REVIEW_KEY;
    if (!expected) {
      res.status(503).json({ error: "LEGAL_REVIEW_KEY belum dikonfigurasi pada backend." });
      return null;
    }
    if (safeEqual(scriptKey, expected)) return { name: "skrip-admin-key" };
    loginLimiter.fail(clientKey(req));
    res.status(401).json({ error: "Kunci admin tidak valid." });
    return null;
  }

  res.status(401).json({ error: "Autentikasi admin diperlukan." });
  return null;
}

const loginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});

app.post("/api/admin/login", (req, res) => {
  const config = adminConfig();
  if (!config) {
    return res.status(503).json({
      error: "Login admin belum dikonfigurasi di backend (ADMIN_USERNAME, ADMIN_PASSWORD_HASH, ADMIN_SESSION_SECRET minimal 32 karakter).",
    });
  }
  if (rejectIfLimited(req, res)) return;

  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Username dan password wajib diisi." });
  }

  // Selalu hitung keduanya agar waktu respons tidak membedakan username salah/benar.
  const usernameOk = safeEqual(parsed.data.username, config.username);
  const passwordOk = verifyPassword(parsed.data.password, config.passwordHash);
  if (!usernameOk || !passwordOk) {
    loginLimiter.fail(clientKey(req));
    return res.status(401).json({ error: "Username atau password salah." });
  }

  loginLimiter.reset(clientKey(req));
  const { token, expiresAt } = signSession(
    { sub: config.username, ttlMs: ADMIN_SESSION_TTL_MS },
    config.sessionSecret,
  );
  return res.json({ token, username: config.username, expiresAt });
});

app.get("/api/admin/me", (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  return res.json({ username: admin.name, expiresAt: admin.expiresAt ?? null });
});


// ---------------------------------------------------------------------------
// Admin UMKM Registration Review
// ---------------------------------------------------------------------------

// Admin melihat daftar pendaftaran UMKM.
app.get("/api/admin/registrations", (req, res) => {
  if (!requireAdmin(req, res)) return;

  const filter = parseStatusFilter(req.query.status);

  if (!filter) {
    return res.status(400).json({
      error: "Status harus pending, approved, rejected, atau all.",
    });
  }

  const registrations = Object.values(registrationRecords)
    .filter((record) => filter === "all" || record.status === filter)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  return res.json({
    total: registrations.length,
    registrations,
  });
});

// Admin menyetujui atau menolak pendaftaran UMKM.
app.post("/api/admin/registrations/:applicantId/review", (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;

  const parsedId = applicantIdSchema.safeParse(req.params.applicantId);
  const parsedReview = reviewSchema.safeParse(req.body);

  if (!parsedId.success) {
    return res.status(400).json({
      error: "Applicant ID tidak valid.",
    });
  }

  if (!parsedReview.success) {
    return res.status(400).json({
      error: reviewErrorMessage(parsedReview.error),
    });
  }

  const record = registrationRecords[parsedId.data];

  if (!record) {
    return res.status(404).json({
      error: "Pendaftaran UMKM tidak ditemukan.",
    });
  }

  if (record.status !== "pending") {
    return res.status(409).json({
      error: "Pendaftaran ini sudah diperiksa.",
    });
  }

  const previousRecord = { ...record };

  registrationRecords[parsedId.data] = {
    ...record,
    status: parsedReview.data.status,
    reviewerNote: parsedReview.data.reviewerNote ?? "",
    reviewedAt: new Date().toISOString(),
    reviewedBy: admin.name,
  };

  try {
    persistRegistrationRecords();
  } catch (error) {
    registrationRecords[parsedId.data] = previousRecord;

    console.error("Gagal menyimpan hasil pemeriksaan pendaftaran:", error);

    return res.status(500).json({
      error: "Hasil pemeriksaan gagal disimpan.",
    });
  }

  return res.json({
    success: true,
    message: "Pemeriksaan pendaftaran berhasil disimpan.",
    registration: registrationRecords[parsedId.data],
  });
});


async function getConfirmedWalletTransactions(address: string) {
  const url = `https://eth-sepolia.blockscout.com/api/v2/addresses/${address}/transactions`;
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Blockscout merespons HTTP ${response.status}`);
  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || !("items" in data) || !Array.isArray(data.items)) {
    throw new Error("Format respons transaksi Blockscout tidak valid");
  }
  const transactions = data.items.filter(
    (tx: any) => tx && typeof tx === "object" && typeof tx.hash === "string" &&
      typeof tx.block_number === "number" && tx.block_number > 0 && tx.status === "ok",
  );
  return { confirmedTransactions: transactions.length, transactions };
}

// ---------------------------------------------------------------------------
// RFID Cards Management
// ---------------------------------------------------------------------------
type RfidCardRecord = {
  uid: string;
  businessName: string;
  applicantId: string | null;
  registeredAt: string;
};

const rfidDataFile = join(dataDir, "rfid-cards.json");

let rfidCards: Record<string, RfidCardRecord> = {};

try {
  if (existsSync(rfidDataFile)) {
    const parsed: unknown = JSON.parse(
      readFileSync(rfidDataFile, "utf8"),
    );

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      rfidCards = parsed as Record<string, RfidCardRecord>;
    }
  }
} catch (error) {
  console.error("Gagal membaca data kartu RFID:", error);
}

function persistRfidCards() {
  mkdirSync(dataDir, { recursive: true });

  const tempFile = `${rfidDataFile}.tmp`;

  writeFileSync(tempFile, JSON.stringify(rfidCards, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });

  renameSync(tempFile, rfidDataFile);
}

// Daftarkan kartu RFID. Hanya admin yang boleh mendaftarkan kartu.
app.post("/api/rfid-cards", (req, res) => {
  if (!requireAdmin(req, res)) return;

  const schema = z.object({
    uid: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9]+$/),
    businessName: z.string().trim().min(2).max(100),
    applicantId: applicantIdSchema.optional(),
  });

  const parsed = schema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Data kartu RFID tidak valid.",
      details: parsed.error.flatten(),
    });
  }

  const { uid, businessName, applicantId } = parsed.data;

  if (rfidCards[uid]) {
    return res.status(409).json({
      error: "UID kartu sudah terdaftar.",
    });
  }

  const record: RfidCardRecord = {
    uid,
    businessName,
    applicantId: applicantId ?? null,
    registeredAt: new Date().toISOString(),
  };

  rfidCards[uid] = record;

  try {
    persistRfidCards();
  } catch (error) {
    delete rfidCards[uid];
    console.error("Gagal menyimpan kartu RFID:", error);

    return res.status(500).json({
      error: "Gagal menyimpan data kartu RFID.",
    });
  }

  return res.status(201).json({
    message: "Kartu RFID berhasil didaftarkan.",
    card: record,
  });
});

// Cari identitas UMKM berdasarkan UID kartu.
app.get("/api/rfid-cards/:uid", (req, res) => {
  const uid = req.params.uid;

  if (!/^[a-zA-Z0-9]{1,64}$/.test(uid)) {
    return res.status(400).json({
      error: "Format UID tidak valid.",
    });
  }

  const record = rfidCards[uid];

  if (!record) {
    return res.status(404).json({
      error: "Kartu RFID belum terdaftar.",
    });
  }

  return res.json({
    card: record,
  });
});

/**
- Tautkan kartu RFID yang sudah terdaftar ke profil UMKM.
- Hanya admin yang boleh melakukan perubahan.
 */
app.patch("/api/rfid-cards/:uid/link", (req, res) => {
  if (!requireAdmin(req, res)) return;

  const uid = req.params.uid;

  if (!/^[a-zA-Z0-9]{1,64}$/.test(uid)) {
    return res.status(400).json({
      error: "Format UID tidak valid.",
    });
  }

  const schema = z.object({
    applicantId: applicantIdSchema,
  });

  const parsed = schema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Applicant ID tidak valid.",
      details: parsed.error.flatten(),
    });
  }

  const record = rfidCards[uid];

  if (!record) {
    return res.status(404).json({
      error: "Kartu RFID belum terdaftar.",
    });
  }

  const previousApplicantId = record.applicantId;

  rfidCards[uid] = {
    ...record,
    applicantId: parsed.data.applicantId,
  };

  try {
    persistRfidCards();
  } catch (error) {
    rfidCards[uid] = {
      ...record,
      applicantId: previousApplicantId,
    };

    console.error("Gagal menautkan kartu RFID:", error);

    return res.status(500).json({
      error: "Gagal menyimpan tautan kartu RFID.",
    });
  }

  return res.json({
    message: "Kartu RFID berhasil ditautkan ke profil UMKM.",
    card: rfidCards[uid],
  });
});


// ---------------------------------------------------------------------------
// UMKM Registration
// ---------------------------------------------------------------------------

app.post("/api/registrations", (req, res) => {
  const parsed = registrationSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Data pendaftaran UMKM tidak valid.",
      details: parsed.error.flatten(),
    });
  }

  const input = parsed.data;

  // Cegah pendaftaran berulang menggunakan nomor HP yang sama.
  const normalizedPhone = input.phone.replace(/\D/g, "");

  const duplicate = Object.values(registrationRecords).find(
    (record) =>
      record.phone.replace(/\D/g, "") === normalizedPhone &&
      record.status !== "rejected",
  );

  if (duplicate) {
    return res.status(409).json({
      error: "Nomor HP sudah digunakan untuk pendaftaran UMKM.",
      applicantId: duplicate.applicantId,
      status: duplicate.status,
    });
  }

  const applicantId = `umkm_${randomUUID().replace(/-/g, "")}`;

  const record: UmkmRegistrationRecord = {
    applicantId,
    ...input,
    status: "pending",
    submittedAt: new Date().toISOString(),
  };

  registrationRecords[applicantId] = record;

  try {
    persistRegistrationRecords();
  } catch (error) {
    delete registrationRecords[applicantId];

    console.error("Gagal menyimpan pendaftaran UMKM:", error);

    return res.status(500).json({
      error: "Pendaftaran gagal disimpan di backend.",
    });
  }

  return res.status(201).json({
    success: true,
    message: "Pendaftaran UMKM berhasil dikirim dan menunggu pemeriksaan admin.",
    applicantId,
    status: record.status,
    submittedAt: record.submittedAt,
  });
});

// Pemohon memeriksa status pendaftarannya.
app.get("/api/registrations/:applicantId", (req, res) => {
  const parsedId = applicantIdSchema.safeParse(req.params.applicantId);

  if (!parsedId.success) {
    return res.status(400).json({
      error: "Applicant ID tidak valid.",
    });
  }

  const record = registrationRecords[parsedId.data];

  if (!record) {
    return res.status(404).json({
      error: "Pendaftaran UMKM tidak ditemukan.",
    });
  }

  return res.json({
    applicantId: record.applicantId,
    businessName: record.businessName,
    status: record.status,
    submittedAt: record.submittedAt,
    reviewedAt: record.reviewedAt ?? null,
    reviewerNote: record.reviewerNote ?? "",
  });
});


// ---------------------------------------------------------------------------
// Health Endpoint
// ---------------------------------------------------------------------------
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "EduChain Trust Score API" });
});

// ---------------------------------------------------------------------------
// Education Quiz Submission
// ---------------------------------------------------------------------------
const educationQuizSubmissionSchema = z.object({
  applicantId: applicantIdSchema,
  quizId: z.enum(["finance", "marketing"]),
  answers: z.array(z.number().int().min(0).max(3)).length(5),
});

app.post("/api/education/quiz/submit", (req, res) => {
  const parsed = educationQuizSubmissionSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Data pengumpulan kuis tidak valid.",
      details: parsed.error.flatten(),
    });
  }

  const { applicantId, quizId, answers } = parsed.data;

  const correctAnswers = REQUIRED_QUIZ_ANSWERS[quizId];

  const correctCount = answers.reduce(
    (total, answer, index) =>
      total + (answer === correctAnswers[index] ? 1 : 0),
    0,
  );

  const total = correctAnswers.length;
  const score = Math.round((correctCount / total) * 100);
  const passed = score >= EDUCATION_PASSING_SCORE;

  const recordKey = `${applicantId}:${quizId}`;
  const previous = educationResults[recordKey];

  const record: EducationResultRecord = {
    applicantId,
    quizId,
    score,
    correctCount,
    total,
    passed,
    attempts: (previous?.attempts ?? 0) + 1,
    completedAt: new Date().toISOString(),
  };

  educationResults[recordKey] = record;

  try {
    persistEducationResults();
  } catch (error) {
    if (previous) {
      educationResults[recordKey] = previous;
    } else {
      delete educationResults[recordKey];
    }

    console.error("Gagal menyimpan hasil kuis:", error);

    return res.status(500).json({
      error: "Hasil kuis gagal disimpan.",
    });
  }

  return res.status(200).json({
    message: passed
      ? "Selamat, modul edukasi berhasil diselesaikan."
      : "Nilai belum mencapai batas kelulusan.",
    result: record,
  });
});

// Pemohon dapat memeriksa hasil dua modul wajibnya.
app.get("/api/education/results/:applicantId", (req, res) => {
  const parsedId = applicantIdSchema.safeParse(req.params.applicantId);

  if (!parsedId.success) {
    return res.status(400).json({
      error: "ID pemohon tidak valid.",
    });
  }

  const applicantId = parsedId.data;

  return res.json({
    applicantId,
    results: {
      finance: educationResults[`${applicantId}:finance`] ?? null,
      marketing: educationResults[`${applicantId}:marketing`] ?? null,
    },
  });
});

// ---------------------------------------------------------------------------
// Proposal Submission — Education Gate
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Proposal Submission — Education Gate + Persistent Storage
// ---------------------------------------------------------------------------

app.post("/api/proposals/submit", (req, res) => {
  const parsed = proposalSubmissionSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Data proposal tidak valid.",
      details: parsed.error.flatten(),
    });
  }

  const input = parsed.data;
  const { applicantId } = input;

  // Periksa kelulusan kedua modul dari data backend.
  const financeResult = educationResults[`${applicantId}:finance`];
  const marketingResult = educationResults[`${applicantId}:marketing`];

  const missingModules: string[] = [];

  if (financeResult?.passed !== true) {
    missingModules.push("Finance");
  }

  if (marketingResult?.passed !== true) {
    missingModules.push("Marketing");
  }

  // Tolak pengajuan jika salah satu modul belum lulus.
  if (missingModules.length > 0) {
    return res.status(403).json({
      success: false,
      error: "Proposal belum dapat diajukan.",
      message: "Selesaikan dan lulus kedua modul edukasi terlebih dahulu.",
      missingModules,
    });
  }

  // Buat identitas dan waktu pengajuan di backend.
  const record: ProposalRecord = {
    id: randomUUID(),
    applicantId,
    businessName: input.businessName,
    category: input.category,
    description: input.description,
    targetEth: input.targetEth,
    modules: input.modules,
    status: "submitted",
    submittedAt: new Date().toISOString(),
  };

  proposalRecords[record.id] = record;

  try {
    persistProposalRecords();
  } catch (error) {
    delete proposalRecords[record.id];

    console.error("Gagal menyimpan proposal:", error);

    return res.status(500).json({
      error: "Proposal gagal disimpan di backend.",
    });
  }

  return res.status(201).json({
    success: true,
    educationGate: "passed",
    message: "Proposal berhasil diajukan dan disimpan di backend.",
    proposal: record,
  });
});


// ---------------------------------------------------------------------------
// Update Existing Proposal
// ---------------------------------------------------------------------------

app.put("/api/proposals/:id", (req, res) => {
  const parsedId = z.string().uuid().safeParse(req.params.id);

  if (!parsedId.success) {
    return res.status(400).json({
      error: "ID proposal tidak valid.",
    });
  }

  const parsed = proposalSubmissionSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Data proposal tidak valid.",
      details: parsed.error.flatten(),
    });
  }

  const proposalId = parsedId.data;
  const input = parsed.data;
  const existing = proposalRecords[proposalId];

  if (!existing) {
    return res.status(404).json({
      error: "Proposal tidak ditemukan.",
    });
  }

  // Pastikan Applicant ID sesuai dengan proposal yang akan diedit.
  if (existing.applicantId !== input.applicantId) {
    return res.status(403).json({
      error: "Applicant ID tidak sesuai dengan pemilik proposal.",
    });
  }

  // Pendidikan wajib tetap berstatus lulus di backend.
  const financeResult = educationResults[`${input.applicantId}:finance`];
  const marketingResult = educationResults[`${input.applicantId}:marketing`];

  if (financeResult?.passed !== true || marketingResult?.passed !== true) {
    return res.status(403).json({
      error: "Proposal tidak dapat diperbarui karena modul edukasi wajib belum lulus.",
    });
  }

  // Pertahankan ID, status, dan tanggal pengajuan asli.
  const updatedRecord: ProposalRecord = {
    ...existing,
    businessName: input.businessName,
    category: input.category,
    description: input.description,
    targetEth: input.targetEth,
    modules: input.modules,
  };

  proposalRecords[proposalId] = updatedRecord;

  try {
    persistProposalRecords();
  } catch (error) {
    // Pulihkan data sebelumnya jika penyimpanan gagal.
    proposalRecords[proposalId] = existing;

    console.error("Gagal memperbarui proposal:", error);

    return res.status(500).json({
      error: "Perubahan proposal gagal disimpan di backend.",
    });
  }

  return res.json({
    success: true,
    message: "Proposal berhasil diperbarui dan disimpan di backend.",
    proposal: updatedRecord,
  });
});


// ---------------------------------------------------------------------------
// Get Proposals by Applicant ID
// ---------------------------------------------------------------------------

app.get("/api/proposals/:applicantId", (req, res) => {
  const parsedId = applicantIdSchema.safeParse(req.params.applicantId);

  if (!parsedId.success) {
    return res.status(400).json({
      error: "ID pemohon tidak valid.",
    });
  }

  const applicantId = parsedId.data;

  const proposals = Object.values(proposalRecords)
    .filter((record) => record.applicantId === applicantId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  return res.json({
    applicantId,
    total: proposals.length,
    proposals,
  });
});

// Apply for business legal verification.
app.post("/api/legal-verification", (req, res) => {
  const parsed = legalApplicationSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Data pengajuan legalitas tidak valid.",
      details: parsed.error.flatten(),
    });
  }

  const input = parsed.data;
  const existing = legalRecords[input.applicantId];

  if (existing?.status === "approved") {
    return res.status(409).json({
      error: "Legalitas sudah disetujui; hubungi admin jika ada perubahan data.",
    });
  }

  if (existing?.status === "pending") {
    return res.status(409).json({
      error: "Pengajuan legalitas masih menunggu pemeriksaan.",
    });
  }

  // Simpan riwayat pemeriksaan sebelumnya jika pengajuan pernah ditolak.
  const history = [...(existing?.history ?? [])];

  // Hasil pemeriksaan sudah dicatat ke riwayat saat admin memeriksa; jangan catat dua kali.
  const alreadyLogged = existing
    ? history.some(
        (entry) =>
          entry.status === existing.status &&
          entry.submittedAt === existing.submittedAt &&
          entry.reviewedAt === existing.reviewedAt,
      )
    : false;

  if (existing && !alreadyLogged) {
    history.push({
      businessName: existing.businessName,
      status: existing.status,
      submittedAt: existing.submittedAt,
      ...(existing.reviewedAt
        ? { reviewedAt: existing.reviewedAt }
        : {}),
      ...(existing.reviewerNote !== undefined
        ? { reviewerNote: existing.reviewerNote }
        : {}),
    });
  }

  const record: LegalVerificationRecord = {
    applicantId: input.applicantId,
    businessName: input.businessName,
    nib: input.nib,
    ...(input.evidenceUrl ? { evidenceUrl: input.evidenceUrl } : {}),
    status: "pending",
    submittedAt: new Date().toISOString(),
    history,
  };

  legalRecords[input.applicantId] = record;

  try {
    persistLegalRecords();
  } catch (error) {
    console.error("Gagal menyimpan pengajuan legalitas:", error);

    // Pulihkan data lama jika penyimpanan pengajuan ulang gagal.
    if (existing) {
      legalRecords[input.applicantId] = existing;
    } else {
      delete legalRecords[input.applicantId];
    }

    return res.status(500).json({
      error: "Pengajuan gagal disimpan di backend.",
    });
  }

  return res.status(201).json(publicLegalRecord(record));
});


// An applicant can check only the status associated with their browser-generated ID.
app.get("/api/legal-verification/:applicantId", (req, res) => {
  const parsedId = applicantIdSchema.safeParse(req.params.applicantId);
  if (!parsedId.success) return res.status(400).json({ error: "ID pemohon tidak valid." });
  return res.json(publicLegalRecord(legalRecords[parsedId.data]));
});

/** Nama usaha untuk tampilan admin: dari data legalitas, cadangan dari kartu RFID. Tidak disimpan di laporan. */
function businessNameFor(applicantId: string): string | null {
  const legal = legalRecords[applicantId];
  if (legal) return legal.businessName;

  const registration = registrationRecords[applicantId];
  if (registration) return registration.businessName;

  const card = Object.values(rfidCards).find(
    (entry) => entry.applicantId === applicantId
  );

  return card?.businessName ?? null;
}

// Ringkasan untuk dashboard admin. Data pendanaan ada di kontrak Sepolia / data demo
// frontend, bukan di backend ini, jadi `funding` sengaja null (tidak dipalsukan).
function countByStatus(records: { status: string }[]) {
  const counts = { pending: 0, approved: 0, rejected: 0 };
  for (const record of records) {
    if (record.status === "pending" || record.status === "approved" || record.status === "rejected") {
      counts[record.status] += 1;
    }
  }
  return counts;
}

/** Semua UMKM yang dikenal backend: punya pengajuan legalitas, laporan milestone, atau kartu RFID tertaut. */

function allUmkmIds(): Set<string> {
  const ids = new Set<string>();

  for (const record of Object.values(legalRecords)) {
    ids.add(record.applicantId);
  }

  for (const record of Object.values(milestoneRecords)) {
    ids.add(record.applicantId);
  }

  for (const record of Object.values(educationResults)) {
    ids.add(record.applicantId);
  }

  for (const card of Object.values(rfidCards)) {
    if (card.applicantId) ids.add(card.applicantId);
  }

  for (const record of Object.values(registrationRecords)) {
  ids.add(record.applicantId);
}
  return ids;
}


app.get("/api/admin/summary", (req, res) => {
  if (!requireAdmin(req, res)) return;
  const legal = countByStatus(Object.values(legalRecords));
  const milestones = countByStatus(Object.values(milestoneRecords));
  const registrations = countByStatus(Object.values(registrationRecords));

  return res.json({
  totalUmkm: allUmkmIds().size,
  registrations,
  legal,
  milestones,
  pendingTotal:
    registrations.pending + legal.pending + milestones.pending,
  funding: null,
});
});

app.get("/api/admin/umkm", (req, res) => {
  if (!requireAdmin(req, res)) return;
  const reports = Object.values(milestoneRecords);
  const cards = Object.values(rfidCards);


  const umkm = [...allUmkmIds()]
    .map((applicantId) => {
      const registration = registrationRecords[applicantId];
      const legal = legalRecords[applicantId];
      const card = cards.find((entry) => entry.applicantId === applicantId);
      const mine = reports.filter((report) => report.applicantId === applicantId);
      const times = [
  legal?.submittedAt,
  legal?.reviewedAt,
  card?.registeredAt,
  educationResults[`${applicantId}:finance`]?.completedAt,
  educationResults[`${applicantId}:marketing`]?.completedAt,
  ...mine.flatMap((report) => [report.submittedAt, report.reviewedAt]),
].filter((value): value is string => Boolean(value));

      return {
  applicantId,
  businessName: businessNameFor(applicantId),
  registrationStatus: registration?.status ?? "not_registered",
  nib: legal?.nib ?? null,
  legalStatus: legal?.status ?? ("not_submitted" as const),
  rfidUid: card?.uid ?? null,

  education: {
    finance: educationResults[`${applicantId}:finance`] ?? null,
    marketing: educationResults[`${applicantId}:marketing`] ?? null,
  },

  milestones: { ...countByStatus(mine), total: mine.length },
  lastActivityAt: times.length > 0 ? times.reduce((a, b) => (a > b ? a : b)) : null,
};
    })
    .sort((a, b) => (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""));

  return res.json({ umkm });

});

interface ReviewHistoryEntry {
  id: string;
  type: "legal" | "milestone";
  applicantId: string;
  businessName: string | null;
  subject: string;
  status: "approved" | "rejected";
  reviewedAt: string;
  reviewerNote: string;
  reviewedBy: string | null;
}

// Riwayat keputusan admin dari data yang sudah ada (riwayat legalitas + laporan milestone).
// Entri dikunci per pemeriksaan sehingga data lama yang tercatat ganda hanya muncul sekali.
app.get("/api/admin/review-history", (req, res) => {
  if (!requireAdmin(req, res)) return;
  const entries = new Map<string, ReviewHistoryEntry>();
  const decided = (status: string): status is "approved" | "rejected" =>
    status === "approved" || status === "rejected";

  for (const record of Object.values(legalRecords)) {
    for (const item of [...(record.history ?? []), record]) {
      if (!item.reviewedAt || !decided(item.status)) continue;
      const id = `legal:${record.applicantId}:${item.reviewedAt}`;
      if (entries.has(id)) continue;
      entries.set(id, {
        id,
        type: "legal",
        applicantId: record.applicantId,
        businessName: item.businessName ?? record.businessName,
        subject: "Verifikasi legalitas",
        status: item.status,
        reviewedAt: item.reviewedAt,
        reviewerNote: item.reviewerNote ?? "",
        reviewedBy: item.reviewedBy ?? null,
      });
    }
  }

  for (const report of Object.values(milestoneRecords)) {
    if (!report.reviewedAt || !decided(report.status)) continue;
    const id = `milestone:${report.id}`;
    entries.set(id, {
      id,
      type: "milestone",
      applicantId: report.applicantId,
      businessName: businessNameFor(report.applicantId),
      subject: report.title,
      status: report.status,
      reviewedAt: report.reviewedAt,
      reviewerNote: report.reviewerNote ?? "",
      reviewedBy: report.reviewedBy ?? null,
    });
  }

  return res.json({
    entries: [...entries.values()].sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt)),
  });
});

// Admin-only queue. Verification must be performed manually against legitimate evidence/official sources.
app.get("/api/admin/legal-verifications", (req, res) => {
  if (!requireAdmin(req, res)) return;
  const filter = parseStatusFilter(req.query.status);
  if (!filter) return res.status(400).json({ error: "Status harus pending, approved, rejected, atau all." });
  const rows = Object.values(legalRecords)
    .filter((record) => filter === "all" || record.status === filter)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  return res.json({ requests: rows });
});


app.post("/api/admin/legal-verifications/:applicantId/review", (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;

  const parsedId = applicantIdSchema.safeParse(req.params.applicantId);
  const parsedReview = reviewSchema.safeParse(req.body);

  if (!parsedId.success) {
    return res.status(400).json({ error: "ID pemohon tidak valid." });
  }

  if (!parsedReview.success) {
    return res.status(400).json({ error: reviewErrorMessage(parsedReview.error) });
  }

  const record = legalRecords[parsedId.data];

  if (!record) {
    return res.status(404).json({
      error: "Pengajuan legalitas tidak ditemukan.",
    });
  }

  if (record.status !== "pending") {
    return res.status(409).json({
      error: "Pengajuan ini sudah diperiksa.",
    });
  }

  // Simpan kondisi sebelumnya untuk pemulihan jika penyimpanan gagal.
  const previousRecord = { ...record };
  const reviewedAt = new Date().toISOString();
  const reviewerNote = parsedReview.data.reviewerNote ?? "";

  // Catat hasil pemeriksaan terbaru ke dalam riwayat.
  const history = [...(record.history ?? [])];

  history.push({
    businessName: record.businessName,
    status: parsedReview.data.status,
    submittedAt: record.submittedAt,
    reviewedAt,
    reviewerNote,
    reviewedBy: admin.name,
  });

  record.status = parsedReview.data.status;
  record.reviewerNote = reviewerNote;
  record.reviewedAt = reviewedAt;
  record.reviewedBy = admin.name;
  record.history = history;

  try {
    persistLegalRecords();
  } catch (error) {
    console.error("Gagal menyimpan hasil pemeriksaan legalitas:", error);

    // Pulihkan data sebelumnya jika penyimpanan gagal.
    legalRecords[parsedId.data] = previousRecord;

    return res.status(500).json({
      error: "Hasil pemeriksaan gagal disimpan.",
    });
  }

  return res.json(publicLegalRecord(record));
});


// UMKM submits a milestone report with an evidence URL. Admin approval is separate.
app.post("/api/milestone-reports", (req, res) => {
  const parsed = milestoneApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Data laporan milestone tidak valid.", details: parsed.error.flatten() });
  }
  const input = parsed.data;
  const [year, month, day] = input.dueDate.split("-").map(Number);

  const dueDate = new Date(Date.UTC(year, month - 1, day));

  const isValidDate =
    dueDate.getUTCFullYear() === year &&
    dueDate.getUTCMonth() === month - 1 &&
    dueDate.getUTCDate() === day;

  if (!isValidDate) {
    return res.status(400).json({
      error: "Tanggal jatuh tempo tidak valid.",
    });
  }

  const record: MilestoneReportRecord = {
    id: randomUUID(),
    applicantId: input.applicantId,
    title: input.title,
    dueDate: input.dueDate,
    description: input.description,
    evidenceUrl: input.evidenceUrl,
    status: "pending",
    submittedAt: new Date().toISOString(),
  };
  milestoneRecords[record.id] = record;
  try {
    persistMilestoneRecords();
  } catch (error) {
    console.error("Gagal menyimpan laporan milestone:", error);
    delete milestoneRecords[record.id];
    return res.status(500).json({ error: "Laporan milestone gagal disimpan." });
  }
  return res.status(201).json(record);
});

app.get("/api/milestone-reports/:applicantId", (req, res) => {
  const parsedId = applicantIdSchema.safeParse(req.params.applicantId);
  if (!parsedId.success) return res.status(400).json({ error: "ID pemohon tidak valid." });
  const reports = Object.values(milestoneRecords)
    .filter((record) => record.applicantId === parsedId.data)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
    // Nama admin pemeriksa hanya untuk admin.
    .map(({ reviewedBy: _reviewedBy, ...publicReport }) => publicReport);
  return res.json({ reports });
});

app.get("/api/admin/milestone-reports", (req, res) => {
  if (!requireAdmin(req, res)) return;
  const filter = parseStatusFilter(req.query.status);
  if (!filter) return res.status(400).json({ error: "Status harus pending, approved, rejected, atau all." });
  const reports = Object.values(milestoneRecords)
    .filter((record) => filter === "all" || record.status === filter)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
    .map((record) => ({ ...record, businessName: businessNameFor(record.applicantId) }));
  return res.json({ reports });
});

app.post("/api/admin/milestone-reports/:reportId/review", (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const reportId = z.string().uuid().safeParse(req.params.reportId);
  const parsedReview = reviewSchema.safeParse(req.body);
  if (!reportId.success) return res.status(400).json({ error: "ID laporan tidak valid." });
  if (!parsedReview.success) return res.status(400).json({ error: reviewErrorMessage(parsedReview.error) });

  const report = milestoneRecords[reportId.data];
  if (!report) return res.status(404).json({ error: "Laporan milestone tidak ditemukan." });
  if (report.status !== "pending") {
    return res.status(409).json({ error: "Laporan milestone ini sudah diperiksa." });
  }

  const previous = { ...report };
  milestoneRecords[reportId.data] = {
    ...report,
    status: parsedReview.data.status,
    reviewerNote: parsedReview.data.reviewerNote ?? "",
    reviewedAt: new Date().toISOString(),
    reviewedBy: admin.name,
  };
  try {
    persistMilestoneRecords();
  } catch (error) {
    console.error("Gagal menyimpan hasil pemeriksaan milestone:", error);
    // Kembalikan ke kondisi sebelumnya agar memori sama dengan data tersimpan.
    milestoneRecords[reportId.data] = previous;
    return res.status(500).json({ error: "Hasil pemeriksaan milestone gagal disimpan." });
  }
  return res.json(milestoneRecords[reportId.data]);
});

app.get("/api/wallet/:address/transactions", async (req, res) => {
  const address = req.params.address;
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return res.status(400).json({ error: "Format alamat wallet tidak valid." });
  }
  try {
    const walletData = await getConfirmedWalletTransactions(address);
    const transactions = walletData.transactions.slice(0, 50).map((tx: any) => ({
      hash: tx.hash,
      status: "confirmed",
      blockNumber: tx.block_number,
      timestamp: tx.timestamp ?? null,
      from: tx.from?.hash ?? null,
      to: tx.to?.hash ?? null,
      value: tx.value ?? "0",
      explorerUrl: `https://eth-sepolia.blockscout.com/tx/${tx.hash}`,
    }));
    return res.json({
      network: "Sepolia",
      chainId: 11155111,
      address,
      source: "Blockscout",
      confirmedTransactions: walletData.confirmedTransactions,
      transactions,
      note: "Jumlah transaksi dihitung dari transaksi sukses yang ditemukan pada halaman respons Blockscout yang diambil. Pagination dan verifikasi kepemilikan wallet belum diterapkan.",
    });
  } catch (error) {
    console.error("Gagal mengambil riwayat wallet:", error);
    return res.status(502).json({ error: "Tidak dapat mengambil riwayat transaksi Sepolia dari Blockscout." });
  }
});


app.post("/api/trust-score", async (req, res) => {
  const parsed = trustScoreSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Input Trust Score tidak valid.",
      details: parsed.error.flatten(),
    });
  }

  const applicantId = parsed.data.applicantId;

  const walletAddress = parsed.data.wallet.address;
  let confirmedTransactions = 0;
  let walletSource = "not_connected";

  if (walletAddress) {
    try {
      const walletData = await getConfirmedWalletTransactions(walletAddress);
      confirmedTransactions = walletData.confirmedTransactions;
      walletSource = "Blockscout Sepolia";
    } catch (error) {
      console.error("Gagal mengambil riwayat wallet:", error);

      return res.status(502).json({
        error: "Gagal mengambil riwayat wallet dari Blockscout Sepolia.",
      });
    }
  }

  // Status pendidikan hanya diambil dari database backend.
  const financeResult = applicantId
    ? educationResults[`${applicantId}:finance`]
    : undefined;

  const marketingResult = applicantId
    ? educationResults[`${applicantId}:marketing`]
    : undefined;

  const education = {
    financePassed: financeResult?.passed === true,
    marketingPassed: marketingResult?.passed === true,
  };

  // Status legalitas hanya berasal dari hasil pemeriksaan admin.
  const legalRecord = applicantId
    ? legalRecords[applicantId]
    : undefined;

  const legalVerified = legalRecord?.status === "approved";

  // Laporan milestone hanya berasal dari backend.
  const verifiedMilestoneReports = applicantId
    ? milestoneRecordsForScore(applicantId)
    : [];

  const inputForScore = {
    ...parsed.data,
    education,
    legalVerified,
    milestoneReports: verifiedMilestoneReports,
    wallet: {
      confirmedTransactions,
    },
  };

  const result = computeTrustScore(inputForScore);

  return res.json({
    mode: "prototype",
    walletSource,
    confirmedTransactions,

    education,
    educationStatus: {
      finance: financeResult ?? null,
      marketing: marketingResult ?? null,
    },

    legalVerificationStatus: legalRecord?.status ?? "not_submitted",

    warning:
      "Status edukasi, legalitas, dan milestone diambil dari data backend. Sistem masih berupa prototipe dan identitas pemohon serta kepemilikan wallet belum diverifikasi secara independen.",

    ...result,
  });
});


app.listen(PORT, "0.0.0.0", () => {
  console.log(`EduChain Trust Score API berjalan pada port ${PORT}`);
  console.log("Endpoint health: /api/health");
  console.log("Endpoint pendaftaran RFID: /api/rfid-cards");
  console.log("Endpoint pencarian RFID: /api/rfid-cards/:uid");
  console.log("Endpoint pengajuan legalitas: /api/legal-verification");
  console.log("Endpoint login admin: /api/admin/login");
  console.log("Endpoint ringkasan admin: /api/admin/summary");
  console.log("Endpoint data UMKM admin: /api/admin/umkm");
  console.log("Endpoint riwayat pemeriksaan admin: /api/admin/review-history");
  console.log("Endpoint admin legalitas: /api/admin/legal-verifications");
  console.log("Endpoint kompatibilitas persetujuan legalitas: /api/admin/legal-verification/:applicantId/approve");
  console.log("Endpoint laporan milestone: /api/milestone-reports");
  console.log("Endpoint admin milestone: /api/admin/milestone-reports");
  console.log("Endpoint riwayat wallet: /api/wallet/:address/transactions");
  console.log("Endpoint Trust Score: /api/trust-score");
  console.log(`Penyimpanan pengajuan legalitas: ${dataFile}`);
  console.log(`Penyimpanan laporan milestone: ${milestoneDataFile}`);
  console.log(`Penyimpanan proposal: ${proposalDataFile}`);
  if (!adminConfig()) {
    console.warn("PERINGATAN: login admin belum dikonfigurasi (ADMIN_USERNAME, ADMIN_PASSWORD_HASH, ADMIN_SESSION_SECRET >= 32 karakter).");
  }
});