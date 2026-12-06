
const API_BASE_URL = (
  import.meta.env.VITE_TRUST_SCORE_API_URL || "http://127.0.0.1:3001"
).replace(/\/+$/, "");

export type LegalVerificationStatusValue =
  | "not_submitted"
  | "pending"
  | "approved"
  | "rejected";

export interface LegalVerificationHistoryEntry {
  businessName: string;
  status: LegalVerificationStatusValue;
  submittedAt: string;
  reviewedAt?: string | null;
  reviewerNote?: string;
}

export interface LegalVerificationStatus {
  status: LegalVerificationStatusValue;
  businessName?: string;
  submittedAt?: string;
  reviewedAt?: string | null;
  reviewerNote?: string;
  history?: LegalVerificationHistoryEntry[];
}

export interface LegalVerificationApplication {
  applicantId: string;
  businessName: string;
  nib: string;
  evidenceUrl?: string;
}

async function readJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    let message =
      data && typeof data.error === "string"
        ? data.error
        : `Permintaan gagal (HTTP ${response.status}).`;

    const fieldErrors = data?.details?.fieldErrors;

    if (fieldErrors && typeof fieldErrors === "object") {
      const details = Object.entries(fieldErrors)
        .map(([field, errors]) => {
          if (Array.isArray(errors) && errors.length > 0) {
            return `${field}: ${errors.join(", ")}`;
          }
          return null;
        })
        .filter(Boolean);

      if (details.length > 0) {
        message += ` Detail: ${details.join("; ")}`;
      }
    }

    throw new Error(message);
  }

  return data as T;
}

export async function getLegalVerificationStatus(
  applicantId: string,
): Promise<LegalVerificationStatus> {
  const response = await fetch(
    `${API_BASE_URL}/api/legal-verification/${encodeURIComponent(applicantId)}`,
    { headers: { Accept: "application/json" } },
  );

  return readJson<LegalVerificationStatus>(response);
}

export async function submitLegalVerification(
  application: LegalVerificationApplication,
): Promise<LegalVerificationStatus> {
  const response = await fetch(`${API_BASE_URL}/api/legal-verification`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(application),
  });

  return readJson<LegalVerificationStatus>(response);
}
