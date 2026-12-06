import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

import {
  ADMIN_PASS, ADMIN_USER, MILESTONE_ID, SCRIPT_KEY,
  api, login, seedLegal, seedMilestones, startServer, type TestServer,
} from "./helpers.ts";

describe("auth admin", () => {
  let server: TestServer;
  before(async () => { server = await startServer({ legal: seedLegal, milestones: seedMilestones }); });
  after(async () => { await server.stop(); });

  test("login dengan password salah → 401 dengan pesan umum", async () => {
    const res = await api(server, "/api/admin/login", { method: "POST", body: { username: ADMIN_USER, password: "salah" } });
    assert.equal(res.status, 401);
    assert.equal(res.data.token, undefined);
  });

  test("login dengan username salah → 401 dengan pesan sama persis seperti password salah", async () => {
    const wrongUser = await api(server, "/api/admin/login", { method: "POST", body: { username: "bukan-admin", password: ADMIN_PASS } });
    const wrongPass = await api(server, "/api/admin/login", { method: "POST", body: { username: ADMIN_USER, password: "salah" } });
    assert.equal(wrongUser.status, 401);
    assert.deepEqual(wrongUser.data, wrongPass.data);
  });

  test("login benar → token; /me memakai Bearer", async () => {
    const token = await login(server);
    const me = await api(server, "/api/admin/me", { token });
    assert.equal(me.status, 200);
    assert.equal(me.data.username, ADMIN_USER);
    assert.equal(typeof me.data.expiresAt, "number");
  });

  test("/me tanpa token atau token diubah → 401", async () => {
    assert.equal((await api(server, "/api/admin/me")).status, 401);
    const token = await login(server);
    assert.equal((await api(server, "/api/admin/me", { token: token.slice(0, -2) + "xx" })).status, 401);
  });

  test("endpoint admin menolak tanpa kredensial", async () => {
    assert.equal((await api(server, "/api/admin/legal-verifications")).status, 401);
    assert.equal((await api(server, "/api/admin/milestone-reports")).status, 401);
  });

  test("x-admin-key lama tetap bekerja untuk skrip; key salah → 401", async () => {
    assert.equal((await api(server, "/api/admin/legal-verifications", { key: SCRIPT_KEY })).status, 200);
    assert.equal((await api(server, "/api/admin/legal-verifications", { key: "salah" })).status, 401);
  });

  test("route lama approve dengan x-admin-token sudah tidak ada", async () => {
    const res = await api(server, "/api/admin/legal-verification/applicant-A-pending/approve", { method: "POST" });
    assert.equal(res.status, 404);
  });
});

describe("login tidak dikonfigurasi", () => {
  let server: TestServer;
  before(async () => {
    server = await startServer({}, { ADMIN_USERNAME: "", ADMIN_PASSWORD_HASH: "", ADMIN_SESSION_SECRET: "" });
  });
  after(async () => { await server.stop(); });

  test("login → 503", async () => {
    const res = await api(server, "/api/admin/login", { method: "POST", body: { username: "a", password: "b" } });
    assert.equal(res.status, 503);
  });
});

describe("pembatas percobaan login", () => {
  let server: TestServer;
  before(async () => { server = await startServer(); });
  after(async () => { await server.stop(); });

  test("5 kegagalan → percobaan berikutnya 429 dengan Retry-After, bahkan password benar", async () => {
    for (let i = 0; i < 5; i++) {
      const res = await api(server, "/api/admin/login", { method: "POST", body: { username: ADMIN_USER, password: "salah" } });
      assert.equal(res.status, 401);
    }
    const blocked = await api(server, "/api/admin/login", { method: "POST", body: { username: ADMIN_USER, password: ADMIN_PASS } });
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get("retry-after")) >= 1);
  });
});

describe("pemeriksaan legalitas", () => {
  let server: TestServer;
  let token: string;
  before(async () => {
    server = await startServer({ legal: seedLegal, milestones: seedMilestones });
    token = await login(server);
  });
  after(async () => { await server.stop(); });

  test("daftar default pending; status=all semua; status tak dikenal → 400", async () => {
    const pending = await api(server, "/api/admin/legal-verifications", { token });
    assert.deepEqual(pending.data.requests.map((r: any) => r.applicantId), ["applicant-A-pending"]);
    const all = await api(server, "/api/admin/legal-verifications?status=all", { token });
    assert.equal(all.data.requests.length, 2);
    assert.equal((await api(server, "/api/admin/legal-verifications?status=apa-saja", { token })).status, 400);
  });

  test("tolak tanpa catatan → 400", async () => {
    const res = await api(server, "/api/admin/legal-verifications/applicant-A-pending/review", {
      method: "POST", token, body: { status: "rejected" },
    });
    assert.equal(res.status, 400);
    assert.match(res.data.error, /catatan/i);
  });

  test("setuju dengan catatan → tersimpan beserta nama admin pemeriksa", async () => {
    const res = await api(server, "/api/admin/legal-verifications/applicant-A-pending/review", {
      method: "POST", token, body: { status: "approved", reviewerNote: "NIB cocok dengan OSS." },
    });
    assert.equal(res.status, 200);
    const all = await api(server, "/api/admin/legal-verifications?status=all", { token });
    const rec = all.data.requests.find((r: any) => r.applicantId === "applicant-A-pending");
    assert.equal(rec.status, "approved");
    assert.equal(rec.reviewerNote, "NIB cocok dengan OSS.");
    assert.equal(rec.reviewedBy, ADMIN_USER);
    assert.equal(rec.history.at(-1).reviewedBy, ADMIN_USER);
  });

  test("ajukan ulang setelah ditolak tidak menggandakan riwayat penolakan", async () => {
    const res = await api(server, "/api/legal-verification", {
      method: "POST",
      body: { applicantId: "applicant-B-rejected", businessName: "Usaha B", nib: "2222222222222" },
    });
    assert.equal(res.status, 201);
    const all = await api(server, "/api/admin/legal-verifications?status=all", { token });
    const rec = all.data.requests.find((r: any) => r.applicantId === "applicant-B-rejected");
    assert.equal(rec.status, "pending");
    assert.equal(rec.history.length, 1);
  });
});

describe("pemeriksaan milestone", () => {
  let server: TestServer;
  let token: string;
  before(async () => {
    server = await startServer({ legal: seedLegal, milestones: seedMilestones });
    token = await login(server);
  });
  after(async () => { await server.stop(); });

  test("daftar mendukung status=all dan menolak status tak dikenal", async () => {
    assert.equal((await api(server, "/api/admin/milestone-reports?status=all", { token })).data.reports.length, 1);
    assert.equal((await api(server, "/api/admin/milestone-reports?status=ngawur", { token })).status, 400);
  });

  test("daftar menyertakan nama usaha dari data legalitas", async () => {
    const res = await api(server, "/api/admin/milestone-reports", { token });
    assert.equal(res.data.reports[0].businessName, "Usaha A");
  });

  test("tolak tanpa catatan → 400", async () => {
    const res = await api(server, `/api/admin/milestone-reports/${MILESTONE_ID}/review`, {
      method: "POST", token, body: { status: "rejected" },
    });
    assert.equal(res.status, 400);
  });

  test("gagal menyimpan → 500 dan status di memori dikembalikan ke pending", async () => {
    const blocker = join(server.dir, "data", "milestone-reports.json.tmp");
    mkdirSync(blocker); // writeFileSync ke path ini akan gagal
    const fail = await api(server, `/api/admin/milestone-reports/${MILESTONE_ID}/review`, {
      method: "POST", token, body: { status: "approved", reviewerNote: "OK" },
    });
    assert.equal(fail.status, 500);
    const list = await api(server, "/api/admin/milestone-reports", { token });
    assert.equal(list.data.reports.length, 1, "laporan harus tetap pending setelah gagal simpan");
    rmSync(blocker, { recursive: true });
  });

  test("setuju dengan catatan → tersimpan beserta pemeriksa", async () => {
    const res = await api(server, `/api/admin/milestone-reports/${MILESTONE_ID}/review`, {
      method: "POST", token, body: { status: "approved", reviewerNote: "Bukti sesuai." },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.status, "approved");
    assert.equal(res.data.reviewerNote, "Bukti sesuai.");
    assert.equal(res.data.reviewedBy, ADMIN_USER);
  });
});

describe("ringkasan dashboard", () => {
  let server: TestServer;
  let token: string;
  before(async () => {
    server = await startServer({
      legal: seedLegal,
      milestones: seedMilestones,
      rfid: {
        "0000000001": {
          uid: "0000000001",
          businessName: "Usaha C",
          applicantId: "applicant-C-rfid-only",
          registeredAt: "2026-11-05T00:00:00.000Z",
        },
        "0000000002": { uid: "0000000002", businessName: "Kartu belum ditautkan", applicantId: null, registeredAt: "2026-11-05T00:00:00.000Z" },
      },
    });
    token = await login(server);
  });
  after(async () => { await server.stop(); });

  test("wajib login", async () => {
    assert.equal((await api(server, "/api/admin/summary")).status, 401);
  });

  test("menghitung UMKM unik, status legalitas, status milestone, dan total menunggu", async () => {
    const res = await api(server, "/api/admin/summary", { token });
    assert.equal(res.status, 200);
    assert.equal(res.data.totalUmkm, 3); // A, B (legalitas) + C (hanya kartu RFID); kartu tanpa applicantId tidak dihitung
    assert.deepEqual(res.data.legal, { pending: 1, approved: 0, rejected: 1 });
    assert.deepEqual(res.data.milestones, { pending: 1, approved: 0, rejected: 0 });
    assert.equal(res.data.pendingTotal, 2);
  });

  test("data pendanaan tidak dipalsukan: funding null karena backend belum punya datanya", async () => {
    const res = await api(server, "/api/admin/summary", { token });
    assert.equal(res.data.funding, null);
  });

  test("angka ikut berubah setelah pemeriksaan", async () => {
    await api(server, "/api/admin/legal-verifications/applicant-A-pending/review", {
      method: "POST", token, body: { status: "approved", reviewerNote: "Valid." },
    });
    const res = await api(server, "/api/admin/summary", { token });
    assert.deepEqual(res.data.legal, { pending: 0, approved: 1, rejected: 1 });
    assert.equal(res.data.pendingTotal, 1);
  });
});

describe("validasi URL bukti", () => {
  let server: TestServer;
  before(async () => { server = await startServer(); });
  after(async () => { await server.stop(); });

  const legalBody = (evidenceUrl: string, applicantId = "applicant-X-12345") => ({
    applicantId, businessName: "Usaha X", nib: "1234567890", evidenceUrl,
  });

  test("legalitas menolak skema selain http/https", async () => {
    const res = await api(server, "/api/legal-verification", { method: "POST", body: legalBody("javascript:alert(1)") });
    assert.equal(res.status, 400);
  });

  test("milestone menolak skema selain http/https", async () => {
    const res = await api(server, "/api/milestone-reports", {
      method: "POST",
      body: {
        applicantId: "applicant-X-12345", title: "Judul milestone", dueDate: "2026-12-01",
        description: "Deskripsi bukti yang cukup panjang.", evidenceUrl: "data:text/html,<script>1</script>",
      },
    });
    assert.equal(res.status, 400);
  });

  test("https tetap diterima", async () => {
    const res = await api(server, "/api/legal-verification", { method: "POST", body: legalBody("https://example.com/nib.pdf", "applicant-Y-67890") });
    assert.equal(res.status, 201);
  });
});

describe("data UMKM", () => {
  let server: TestServer;
  let token: string;
  before(async () => {
    server = await startServer({
      legal: { "applicant-A-pending": seedLegal["applicant-A-pending"] },
      milestones: {
        [MILESTONE_ID]: { ...seedMilestones[MILESTONE_ID] },
        "44444444-4444-4444-8444-444444444444": {
          ...seedMilestones[MILESTONE_ID],
          id: "44444444-4444-4444-8444-444444444444",
          status: "approved",
          reviewedAt: "2026-11-06T00:00:00.000Z",
          submittedAt: "2026-11-05T00:00:00.000Z",
          reviewerNote: "OK",
          reviewedBy: "admin",
        },
      },
      rfid: {
        "0000000001": { uid: "0000000001", businessName: "Kartu Usaha A", applicantId: "applicant-A-pending", registeredAt: "2026-11-01T00:00:00.000Z" },
        "0000000003": { uid: "0000000003", businessName: "Usaha C", applicantId: "applicant-C-rfid-only", registeredAt: "2026-11-09T00:00:00.000Z" },
      },
    });
    token = await login(server);
  });
  after(async () => { await server.stop(); });

  test("wajib login", async () => {
    assert.equal((await api(server, "/api/admin/umkm")).status, 401);
  });

  test("menggabungkan legalitas, milestone, dan kartu RFID per UMKM; terbaru di atas", async () => {
    const res = await api(server, "/api/admin/umkm", { token });
    assert.equal(res.status, 200);
    assert.deepEqual(res.data.umkm.map((u: any) => u.applicantId), ["applicant-C-rfid-only", "applicant-A-pending"]);
    const a = res.data.umkm.find((u: any) => u.applicantId === "applicant-A-pending");
    assert.equal(a.businessName, "Usaha A"); // nama dari legalitas, bukan nama kartu
    assert.equal(a.nib, "1111111111111");
    assert.equal(a.legalStatus, "pending");
    assert.equal(a.rfidUid, "0000000001");
    assert.deepEqual(a.milestones, { pending: 1, approved: 1, rejected: 0, total: 2 });
    assert.equal(a.lastActivityAt, "2026-11-06T00:00:00.000Z");
  });

  test("UMKM yang hanya punya kartu RFID: nama dari kartu, legalitas belum diajukan", async () => {
    const res = await api(server, "/api/admin/umkm", { token });
    const c = res.data.umkm.find((u: any) => u.applicantId === "applicant-C-rfid-only");
    assert.equal(c.businessName, "Usaha C");
    assert.equal(c.nib, null);
    assert.equal(c.legalStatus, "not_submitted");
    assert.deepEqual(c.milestones, { pending: 0, approved: 0, rejected: 0, total: 0 });
  });
});

describe("riwayat pemeriksaan", () => {
  let server: TestServer;
  let token: string;
  const dupEntry = {
    businessName: "Usaha L1", status: "rejected", submittedAt: "2026-11-07T05:23:45.144Z",
    reviewedAt: "2026-11-07T05:34:04.292Z", reviewerNote: "Ditolak 1",
  };
  before(async () => {
    server = await startServer({
      legal: {
        "applicant-L1-approved": {
          applicantId: "applicant-L1-approved", businessName: "Usaha L1", nib: "5555555555",
          status: "approved", submittedAt: "2026-11-19T00:00:00.000Z", reviewedAt: "2026-11-20T01:00:00.000Z",
          reviewerNote: "Disetujui oleh admin.",
          history: [dupEntry, { ...dupEntry }], // data lama: entri ganda
        },
        "applicant-L2-pending": {
          applicantId: "applicant-L2-pending", businessName: "Usaha L2", nib: "6666666666",
          status: "pending", submittedAt: "2026-11-21T00:00:00.000Z", history: [],
        },
      },
      milestones: {
        [MILESTONE_ID]: {
          ...seedMilestones[MILESTONE_ID], applicantId: "applicant-L1-approved", status: "approved",
          reviewedAt: "2026-11-21T02:00:00.000Z", reviewerNote: "Bukti sesuai", reviewedBy: "admin",
        },
        "55555555-5555-4555-8555-555555555555": { ...seedMilestones[MILESTONE_ID], id: "55555555-5555-4555-8555-555555555555", applicantId: "applicant-L2-pending" },
      },
    });
    token = await login(server);
  });
  after(async () => { await server.stop(); });

  test("wajib login", async () => {
    assert.equal((await api(server, "/api/admin/review-history")).status, 401);
  });

  test("memuat keputusan legalitas & milestone, terbaru di atas, tanpa entri ganda, tanpa yang masih menunggu", async () => {
    const res = await api(server, "/api/admin/review-history", { token });
    assert.equal(res.status, 200);
    const entries = res.data.entries;
    assert.deepEqual(
      entries.map((e: any) => [e.type, e.status]),
      [["milestone", "approved"], ["legal", "approved"], ["legal", "rejected"]],
    );
  });

  test("setiap entri membawa nama usaha, catatan, dan pemeriksa", async () => {
    const res = await api(server, "/api/admin/review-history", { token });
    const [milestone, legalApproved, legalRejected] = res.data.entries;
    assert.equal(milestone.businessName, "Usaha L1");
    assert.equal(milestone.subject, "Pengadaan bahan baku");
    assert.equal(milestone.reviewerNote, "Bukti sesuai");
    assert.equal(milestone.reviewedBy, "admin");
    assert.equal(legalApproved.reviewerNote, "Disetujui oleh admin.");
    assert.equal(legalApproved.reviewedBy, null); // data lama tanpa pemeriksa
    assert.equal(legalRejected.reviewerNote, "Ditolak 1");
  });
});

describe("endpoint publik tidak membocorkan data admin", () => {
  let server: TestServer;
  before(async () => {
    server = await startServer({
      legal: {
        "applicant-P-approved": {
          applicantId: "applicant-P-approved", businessName: "Usaha P", nib: "7777777777", evidenceUrl: "https://example.com/p",
          status: "approved", submittedAt: "2026-11-01T00:00:00.000Z", reviewedAt: "2026-11-02T00:00:00.000Z",
          reviewerNote: "Valid", reviewedBy: ADMIN_USER,
          history: [{ businessName: "Usaha P", status: "approved", submittedAt: "2026-11-01T00:00:00.000Z", reviewedAt: "2026-11-02T00:00:00.000Z", reviewerNote: "Valid", reviewedBy: ADMIN_USER }],
        },
      },
      milestones: {
        [MILESTONE_ID]: {
          ...seedMilestones[MILESTONE_ID], applicantId: "applicant-P-approved", status: "approved",
          reviewedAt: "2026-11-05T00:00:00.000Z", reviewerNote: "Sesuai", reviewedBy: ADMIN_USER,
        },
      },
    });
  });
  after(async () => { await server.stop(); });

  test("laporan milestone publik menampilkan catatan tetapi bukan nama admin", async () => {
    const res = await api(server, "/api/milestone-reports/applicant-P-approved");
    assert.equal(res.status, 200);
    assert.equal(res.data.reports[0].reviewerNote, "Sesuai");
    assert.equal("reviewedBy" in res.data.reports[0], false);
  });

  test("status legalitas publik tidak memuat NIB, bukti, maupun nama admin", async () => {
    const res = await api(server, "/api/legal-verification/applicant-P-approved");
    assert.equal(res.status, 200);
    const text = JSON.stringify(res.data);
    assert.doesNotMatch(text, /7777777777|example\.com\/p|reviewedBy|"admin"/);
    assert.equal(res.data.reviewerNote, "Valid");
  });
});
