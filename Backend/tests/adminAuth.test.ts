import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createLoginLimiter,
  hashPassword,
  safeEqual,
  signSession,
  verifyPassword,
  verifySession,
} from "../src/adminAuth.ts";

const SECRET = "x".repeat(40);

test("verifyPassword menerima password benar dan menolak yang salah", () => {
  const stored = hashPassword("Rahasia-Admin-1");
  assert.equal(verifyPassword("Rahasia-Admin-1", stored), true);
  assert.equal(verifyPassword("rahasia-admin-1", stored), false);
  assert.equal(verifyPassword("", stored), false);
});

test("hashPassword memakai salt acak", () => {
  assert.notEqual(hashPassword("sama"), hashPassword("sama"));
});

test("verifyPassword menolak hash rusak tanpa melempar error", () => {
  assert.equal(verifyPassword("apa saja", ""), false);
  assert.equal(verifyPassword("apa saja", "bukan-hash"), false);
  assert.equal(verifyPassword("apa saja", "scrypt$1$2$3$zz$zz"), false);
});

test("safeEqual membandingkan string dengan panjang berbeda tanpa error", () => {
  assert.equal(safeEqual("abc", "abc"), true);
  assert.equal(safeEqual("abc", "abd"), false);
  assert.equal(safeEqual("abc", "abcd"), false);
});

test("sesi valid dapat diverifikasi", () => {
  const now = 1_000_000;
  const { token, expiresAt } = signSession({ sub: "admin", ttlMs: 60_000, now }, SECRET);
  assert.equal(expiresAt, now + 60_000);
  assert.deepEqual(verifySession(token, SECRET, now + 1000), { sub: "admin", exp: now + 60_000 });
});

test("sesi kedaluwarsa ditolak", () => {
  const now = 1_000_000;
  const { token } = signSession({ sub: "admin", ttlMs: 60_000, now }, SECRET);
  assert.equal(verifySession(token, SECRET, now + 60_001), null);
});

test("sesi dengan payload diubah atau secret lain ditolak", () => {
  const now = 1_000_000;
  const { token } = signSession({ sub: "admin", ttlMs: 60_000, now }, SECRET);
  const [payload, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ sub: "root", exp: now + 99_999_999 })).toString("base64url");
  assert.equal(verifySession(`${forged}.${sig}`, SECRET, now), null);
  assert.equal(verifySession(`${payload}.${sig}`, "y".repeat(40), now), null);
  assert.equal(verifySession("sampah", SECRET, now), null);
  assert.equal(verifySession("", SECRET, now), null);
});

test("limiter memblokir setelah batas gagal dan pulih setelah jendela waktu", () => {
  let t = 0;
  const limiter = createLoginLimiter({ max: 3, windowMs: 1000, now: () => t });
  for (let i = 0; i < 3; i++) {
    assert.equal(limiter.check("ip").blocked, false);
    limiter.fail("ip");
  }
  const blocked = limiter.check("ip");
  assert.equal(blocked.blocked, true);
  assert.ok(blocked.retryAfterSec >= 1);
  assert.equal(limiter.check("ip-lain").blocked, false);
  t = 1001;
  assert.equal(limiter.check("ip").blocked, false);
});

test("limiter direset saat login berhasil", () => {
  const limiter = createLoginLimiter({ max: 2, windowMs: 1000, now: () => 0 });
  limiter.fail("ip");
  limiter.reset("ip");
  limiter.fail("ip");
  assert.equal(limiter.check("ip").blocked, false);
});
