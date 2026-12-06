const API_BASE_URL = (
  import.meta.env.VITE_TRUST_SCORE_API_URL || "http://127.0.0.1:3001"
).replace(/\/+$/, "");

export type MilestoneReportStatus = "pending" | "approved" | "rejected";

export interface MilestoneReport {
  id: string;
  applicantId: string;
  title: string;
  dueDate: string;
  description: string;
  evidenceUrl: string;
  status: MilestoneReportStatus;
  submittedAt: string;
  reviewedAt?: string | null;
  reviewerNote?: string;
}

export interface SubmitMilestoneReportInput {
  applicantId: string;
  title: string;
  dueDate: string;
  description: string;
  evidenceUrl: string;
}

async function readJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data && typeof data.error === "string"
      ? data.error
      : `Permintaan gagal (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return data as T;
}

export async function getMilestoneReports(applicantId: string): Promise<MilestoneReport[]> {
  const response = await fetch(
    `${API_BASE_URL}/api/milestone-reports/${encodeURIComponent(applicantId)}`,
    { headers: { Accept: "application/json" } },
  );
  const data = await readJson<{ reports: MilestoneReport[] }>(response);
  return data.reports;
}

export async function submitMilestoneReport(
  input: SubmitMilestoneReportInput,
): Promise<MilestoneReport> {
  const response = await fetch(`${API_BASE_URL}/api/milestone-reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(input),
  });
  return readJson<MilestoneReport>(response);
}
