
import { useEffect, useState } from "react";
import { getQuizResults } from "./quizStore";

export const REQUIRED_CERT_MODULES = ["finance", "marketing"] as const;

export interface Certification {
  id: string;
  userName: string;
  issuedAt: number;
  finance: boolean;
  marketing: boolean;
}

const LEGACY_KEY = "educhain.cert.v1";
const KEY = "educhain.cert.v1:";
const listeners = new Set<() => void>();

const storageKey = (applicantId?: string) =>
  applicantId?.trim() ? `${KEY}${applicantId.trim()}` : LEGACY_KEY;

const emit = () => listeners.forEach((fn) => fn());

export const moduleStatus = () => {
  const results = getQuizResults();

  return {
    finance: !!results.finance?.passed,
    marketing: !!results.marketing?.passed,
  };
};

export const isEligible = (): boolean => {
  const status = moduleStatus();
  return REQUIRED_CERT_MODULES.every((module) => status[module]);
};

export const getCertification = (
  applicantId?: string,
): Certification | null => {
  try {
    const raw = localStorage.getItem(storageKey(applicantId));
    return raw ? (JSON.parse(raw) as Certification) : null;
  } catch {
    return null;
  }
};

const genCertId = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const rand = Array.from({ length: 6 }, () =>
    chars[Math.floor(Math.random() * chars.length)],
  ).join("");

  return `EDU-${new Date().getFullYear()}-${rand}`;
};

export const issueCertification = (
  userName: string,
  applicantId?: string,
): Certification | null => {
  if (!isEligible()) return null;

  const status = moduleStatus();
  const existing = getCertification(applicantId);

  const cert: Certification = {
    id: existing?.id ?? genCertId(),
    userName: userName.trim() || existing?.userName || "EduChain Entrepreneur",
    issuedAt: existing?.issuedAt ?? Date.now(),
    finance: status.finance,
    marketing: status.marketing,
  };

  localStorage.setItem(storageKey(applicantId), JSON.stringify(cert));
  emit();

  return cert;
};

export const revokeCertification = (applicantId?: string) => {
  localStorage.removeItem(storageKey(applicantId));
  emit();
};

const subscribe = (fn: () => void, applicantId?: string) => {
  listeners.add(fn);

  const onStorage = (event: StorageEvent) => {
    if (
      event.key === storageKey(applicantId) ||
      event.key === "educhain.quiz.v1"
    ) {
      fn();
    }
  };

  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
};

export const useCertification = (applicantId?: string) => {
  const [cert, setCert] = useState<Certification | null>(
    () => getCertification(applicantId),
  );
  const [eligible, setEligible] = useState(() => isEligible());
  const [status, setStatus] = useState(() => moduleStatus());

  useEffect(() => {
    const refresh = () => {
      setCert(getCertification(applicantId));
      setEligible(isEligible());
      setStatus(moduleStatus());
    };

    const unsubscribe = subscribe(refresh, applicantId);

    window.addEventListener("educhain:quiz-updated", refresh);
    refresh();

    return () => {
      unsubscribe();
      window.removeEventListener("educhain:quiz-updated", refresh);
    };
  }, [applicantId]);

  return { cert, eligible, status };
};
