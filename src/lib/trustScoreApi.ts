
import type { TrustResult } from "./trustScore";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || `${window.location.protocol}//${window.location.hostname}:3001`;

export interface TrustScoreApiInput {
  applicantId: string;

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
    address?: string;
    confirmedTransactions?: number;
  };
}

export async function fetchTrustScore(
  input: TrustScoreApiInput
): Promise<TrustResult> {
  const response = await fetch(`${API_BASE_URL}/api/trust-score`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    let errorMessage = `Gagal mengambil Trust Score dari Backend (${response.status})`;

    try {
      const errorData = await response.json();

      if (typeof errorData.error === "string") {
        errorMessage = errorData.error;
      }
    } catch {
      // Gunakan pesan error default jika respons bukan JSON.
    }

    throw new Error(errorMessage);
  }

  const result: TrustResult = await response.json();

  return result;
}
