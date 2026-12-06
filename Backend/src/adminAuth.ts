import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

// Autentikasi admin tanpa dependensi tambahan.
// - Password disimpan sebagai hash scrypt di env (bukan teks biasa).
// - Sesi berupa token bertanda tangan HMAC dengan masa berlaku (stateless).

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;

/** Bandingkan dua string dalam waktu konstan. Panjang berbeda → false. */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    // Tetap lakukan satu perbandingan agar waktu tidak membocorkan panjang.
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/** Format: scrypt$N$r$p$salt(base64)$hash(base64) */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P });
  return ["scrypt", SCRYPT_N, SCRYPT_R, SCRYPT_P, salt.toString("base64"), hash.toString("base64")].join("$");
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const parts = stored.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return false;
    const [, n, r, p, saltB64, hashB64] = parts;
    const N = Number(n);
    const R = Number(r);
    const P = Number(p);
    if (![N, R, P].every((v) => Number.isInteger(v) && v > 0)) return false;
    const salt = Buffer.from(saltB64, "base64");
    const expected = Buffer.from(hashB64, "base64");
    if (salt.length === 0 || expected.length === 0) return false;
    const actual = scryptSync(password, salt, expected.length, { N, r: R, p: P });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export interface SessionPayload {
  sub: string;
  exp: number;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signSession(
  input: { sub: string; ttlMs: number; now?: number },
  secret: string,
): { token: string; expiresAt: number } {
  const now = input.now ?? Date.now();
  const exp = now + input.ttlMs;
  const payload = Buffer.from(JSON.stringify({ sub: input.sub, exp })).toString("base64url");
  return { token: `${payload}.${sign(payload, secret)}`, expiresAt: exp };
}

export function verifySession(token: string, secret: string, now: number = Date.now()): SessionPayload | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payload, signature] = parts;
  if (!safeEqual(signature, sign(payload, secret))) return null;
  try {
    const data: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data || typeof data !== "object") return null;
    const { sub, exp } = data as Partial<SessionPayload>;
    if (typeof sub !== "string" || typeof exp !== "number" || !Number.isFinite(exp)) return null;
    if (exp <= now) return null;
    return { sub, exp };
  } catch {
    return null;
  }
}

/** Pembatas percobaan login gagal per kunci (mis. alamat IP), disimpan di memori. */
export function createLoginLimiter(options: { max: number; windowMs: number; now?: () => number }) {
  const now = options.now ?? Date.now;
  const failures = new Map<string, { count: number; windowStart: number }>();

  function current(key: string) {
    const entry = failures.get(key);
    if (!entry) return undefined;
    if (now() - entry.windowStart >= options.windowMs) {
      failures.delete(key);
      return undefined;
    }
    return entry;
  }

  return {
    check(key: string): { blocked: boolean; retryAfterSec: number } {
      const entry = current(key);
      if (!entry || entry.count < options.max) return { blocked: false, retryAfterSec: 0 };
      const remainingMs = entry.windowStart + options.windowMs - now();
      return { blocked: true, retryAfterSec: Math.max(1, Math.ceil(remainingMs / 1000)) };
    },
    fail(key: string) {
      const entry = current(key);
      if (entry) entry.count += 1;
      else failures.set(key, { count: 1, windowStart: now() });
    },
    reset(key: string) {
      failures.delete(key);
    },
  };
}
