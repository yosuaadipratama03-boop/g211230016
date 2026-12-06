// Klien API untuk Admin Dashboard.
// Keamanan: tidak ada kunci admin di kode frontend atau variabel VITE_*.
// Admin login dengan username + password; backend membalas token sesi
// bertanda tangan yang disimpan di sessionStorage (hilang saat tab ditutup).

const API_BASE_URL = (
  import.meta.env.VITE_TRUST_SCORE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3001`
).replace(/\/+$/, "");

const SESSION_KEY = "educhain.admin.session.v1";

/** Dikirim ke window saat sesi berakhir (401 / kedaluwarsa) agar layout bisa mengarahkan ke login. */
export const ADMIN_SESSION_ENDED_EVENT = "educhain:admin-session-ended";

export interface AdminSession {
  token: string;
  username: string;
  /** Epoch milidetik. */
  expiresAt: number;
}

export class AdminAuthError extends Error {
  constructor(message = "Sesi admin berakhir. Silakan login ulang.") {
    super(message);
    this.name = "AdminAuthError";
  }
}

function isSession(value: unknown): value is AdminSession {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.token === "string" &&
    v.token.length > 0 &&
    typeof v.username === "string" &&
    typeof v.expiresAt === "number"
  );
}

export function saveAdminSession(session: AdminSession): void {
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearAdminSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage tidak tersedia */
  }
}

export function getAdminSession(): AdminSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isSession(parsed) || parsed.expiresAt <= Date.now()) {
      clearAdminSession();
      return null;
    }
    return parsed;
  } catch {
    clearAdminSession();
    return null;
  }
}

function endSession(): void {
  clearAdminSession();
  window.dispatchEvent(new Event(ADMIN_SESSION_ENDED_EVENT));
}

async function errorMessage(response: Response): Promise<string> {
  const data: unknown = await response.json().catch(() => null);
  if (data && typeof data === "object" && "error" in data && typeof data.error === "string") {
    return data.error;
  }
  return `Permintaan gagal (HTTP ${response.status}).`;
}

async function safeFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new Error("Tidak dapat terhubung ke server. Pastikan backend EduChain sedang berjalan.");
  }
}

export async function adminLogin(username: string, password: string): Promise<AdminSession> {
  const response = await safeFetch(`${API_BASE_URL}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) throw new Error(await errorMessage(response));

  const data: unknown = await response.json().catch(() => null);
  if (!isSession(data)) throw new Error("Respons login dari server tidak valid.");
  const session: AdminSession = { token: data.token, username: data.username, expiresAt: data.expiresAt };
  saveAdminSession(session);
  return session;
}

export function adminLogout(): void {
  clearAdminSession();
}

export async function adminRequest<T>(
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown } = {},
): Promise<T> {
  const session = getAdminSession();
  if (!session) {
    endSession();
    throw new AdminAuthError();
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${session.token}`,
  };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";

  const response = await safeFetch(`${API_BASE_URL}${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

  if (response.status === 401) {
    const message = await errorMessage(response);
    endSession();
    throw new AdminAuthError(message);
  }
  if (!response.ok) throw new Error(await errorMessage(response));
  return (await response.json()) as T;
}

export function getAdminMe() {
  return adminRequest<{ username: string; expiresAt: number | null }>("/api/admin/me");
}

export interface StatusCounts {
  pending: number;
  approved: number;
  rejected: number;
}

export interface AdminSummary {
  totalUmkm: number;
  registrations: StatusCounts;
  legal: StatusCounts;
  milestones: StatusCounts;
  pendingTotal: number;
  funding: null;
}

export function getAdminSummary() {
  return adminRequest<AdminSummary>("/api/admin/summary");
}

export async function getAdminRegistrations(
  filter: ReviewFilter,
): Promise<AdminRegistration[]> {
  const data = await adminRequest<{ registrations: AdminRegistration[] }>(
    `/api/admin/registrations?status=${filter}`,
  );

  return data.registrations;
}

export async function reviewAdminRegistration(
  applicantId: string,
  decision: ReviewDecision,
): Promise<void> {
  await adminRequest(
    `/api/admin/registrations/${encodeURIComponent(applicantId)}/review`,
    {
      method: "POST",
      body: decision,
    },
  );
}

export type ReviewStatus = "pending" | "approved" | "rejected";
export type ReviewFilter = ReviewStatus | "all";
export interface AdminRegistration {
  applicantId: string;
  businessName: string;
  ownerName: string;
  phone: string;
  address: string;
  category: string;
  description: string;
  status: ReviewStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewerNote?: string;
  reviewedBy?: string;
}

export interface ReviewDecision {
  status: "approved" | "rejected";
  reviewerNote?: string;
}

export interface AdminLegalHistoryEntry {
  businessName: string;
  status: ReviewStatus;
  submittedAt: string;
  reviewedAt?: string | null;
  reviewerNote?: string;
  reviewedBy?: string;
}

export interface AdminLegalRecord {
  applicantId: string;
  businessName: string;
  nib: string;
  evidenceUrl?: string;
  status: ReviewStatus;
  submittedAt: string;
  reviewedAt?: string | null;
  reviewerNote?: string;
  reviewedBy?: string;
  history?: AdminLegalHistoryEntry[];
}

export async function getAdminLegal(filter: ReviewFilter): Promise<AdminLegalRecord[]> {
  const data = await adminRequest<{ requests: AdminLegalRecord[] }>(
    `/api/admin/legal-verifications?status=${filter}`,
  );
  return data.requests;
}

export async function reviewAdminLegal(applicantId: string, decision: ReviewDecision): Promise<void> {
  await adminRequest(`/api/admin/legal-verifications/${encodeURIComponent(applicantId)}/review`, {
    method: "POST",
    body: decision,
  });
}

export interface AdminMilestoneReport {
  id: string;
  applicantId: string;
  /** Diturunkan backend dari data legalitas/RFID; null jika belum tercatat. */
  businessName: string | null;
  title: string;
  dueDate: string;
  description: string;
  evidenceUrl: string;
  status: ReviewStatus;
  submittedAt: string;
  reviewedAt?: string | null;
  reviewerNote?: string;
  reviewedBy?: string;
}

export async function getAdminMilestones(filter: ReviewFilter): Promise<AdminMilestoneReport[]> {
  const data = await adminRequest<{ reports: AdminMilestoneReport[] }>(
    `/api/admin/milestone-reports?status=${filter}`,
  );
  return data.reports;
}

export async function reviewAdminMilestone(reportId: string, decision: ReviewDecision): Promise<void> {
  await adminRequest(`/api/admin/milestone-reports/${encodeURIComponent(reportId)}/review`, {
    method: "POST",
    body: decision,
  });
}

export type UmkmLegalStatus = ReviewStatus | "not_submitted";

export interface AdminUmkm {
  applicantId: string;
  businessName: string | null;

  registrationStatus: "pending" | "approved" | "rejected" | "not_registered";

  nib: string | null;
  legalStatus: UmkmLegalStatus;
  rfidUid: string | null;
  milestones: {
    pending: number;
    approved: number;
    rejected: number;
    total: number;
  };
  lastActivityAt: string | null;
}

export async function getAdminUmkm(): Promise<AdminUmkm[]> {
  const data = await adminRequest<{ umkm: AdminUmkm[] }>("/api/admin/umkm");
  return data.umkm;
}

export interface AdminHistoryEntry {
  id: string;
  type: "legal" | "milestone";
  applicantId: string;
  businessName: string | null;
  subject: string;
  status: "approved" | "rejected";
  reviewedAt: string;
  reviewerNote: string;
  /** null untuk data lama yang dicatat sebelum nama pemeriksa disimpan. */
  reviewedBy: string | null;
}

export async function getAdminHistory(): Promise<AdminHistoryEntry[]> {
  const data = await adminRequest<{ entries: AdminHistoryEntry[] }>("/api/admin/review-history");
  return data.entries;
}
