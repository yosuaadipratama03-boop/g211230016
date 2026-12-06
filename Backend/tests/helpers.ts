import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { hashPassword } from "../src/adminAuth.ts";

export const ADMIN_USER = "admin";
export const ADMIN_PASS = "Test-Password-123";
export const SCRIPT_KEY = "script-key-for-tests";

const backendRoot = resolve(import.meta.dirname, "..");

export interface TestServer {
  base: string;
  dir: string;
  stop: () => Promise<void>;
}

/** Jalankan server asli di folder sementara dengan data awal (seed) milik test. */
export async function startServer(
  seed: { legal?: unknown; milestones?: unknown; rfid?: unknown } = {},
  env: Record<string, string | undefined> = {},
): Promise<TestServer> {
  const dir = mkdtempSync(join(tmpdir(), "educhain-test-"));
  mkdirSync(join(dir, "data"));
  if (seed.legal) writeFileSync(join(dir, "data", "legal-verifications.json"), JSON.stringify(seed.legal));
  if (seed.milestones) writeFileSync(join(dir, "data", "milestone-reports.json"), JSON.stringify(seed.milestones));
  if (seed.rfid) writeFileSync(join(dir, "data", "rfid-cards.json"), JSON.stringify(seed.rfid));

  const port = 41000 + Math.floor(Math.random() * 18000);
  const child: ChildProcess = spawn(process.execPath, [join(backendRoot, "node_modules", "tsx", "dist", "cli.mjs"), join(backendRoot, "src", "server.ts")], {
    cwd: dir,
    env: {
      PATH: process.env.PATH,
      PORT: String(port),
      ADMIN_USERNAME: ADMIN_USER,
      ADMIN_PASSWORD_HASH: hashPassword(ADMIN_PASS),
      ADMIN_SESSION_SECRET: "test-secret-" + "x".repeat(40),
      LEGAL_REVIEW_KEY: SCRIPT_KEY,
      ...env,
    } as NodeJS.ProcessEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let log = "";
  await new Promise<void>((resolveStart, reject) => {
    const timer = setTimeout(() => reject(new Error(`Server tidak start dalam 15 detik:\n${log}`)), 15000);
    const onData = (chunk: Buffer) => {
      log += chunk.toString();
      if (log.includes("berjalan pada port")) {
        clearTimeout(timer);
        resolveStart();
      }
    };
    child.stdout?.on("data", onData);
    child.stderr?.on("data", (c: Buffer) => { log += c.toString(); });
    child.on("exit", (code) => reject(new Error(`Server berhenti (kode ${code}):\n${log}`)));
  });

  return {
    base: `http://127.0.0.1:${port}`,
    dir,
    stop: async () => {
      child.removeAllListeners("exit");
      child.kill();
      await new Promise((r) => setTimeout(r, 50));
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export async function api(
  server: TestServer,
  path: string,
  opts: { method?: string; token?: string; key?: string; body?: unknown } = {},
) {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.key) headers["x-admin-key"] = opts.key;
  const res = await fetch(server.base + path, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data: data as any, headers: res.headers };
}

export async function login(server: TestServer): Promise<string> {
  const res = await api(server, "/api/admin/login", {
    method: "POST",
    body: { username: ADMIN_USER, password: ADMIN_PASS },
  });
  if (res.status !== 200) throw new Error(`Login test gagal: ${res.status} ${JSON.stringify(res.data)}`);
  return res.data.token as string;
}

export const MILESTONE_ID = "11111111-1111-4111-8111-111111111111";

export const seedLegal = {
  "applicant-A-pending": {
    applicantId: "applicant-A-pending",
    businessName: "Usaha A",
    nib: "1111111111111",
    evidenceUrl: "https://example.com/a",
    status: "pending",
    submittedAt: "2026-11-03T00:00:00.000Z",
    history: [],
  },
  "applicant-B-rejected": {
    applicantId: "applicant-B-rejected",
    businessName: "Usaha B",
    nib: "2222222222222",
    status: "rejected",
    submittedAt: "2026-11-01T00:00:00.000Z",
    reviewedAt: "2026-11-02T00:00:00.000Z",
    reviewerNote: "Belum lengkap",
    history: [
      {
        businessName: "Usaha B",
        status: "rejected",
        submittedAt: "2026-11-01T00:00:00.000Z",
        reviewedAt: "2026-11-02T00:00:00.000Z",
        reviewerNote: "Belum lengkap",
      },
    ],
  },
};

export const seedMilestones = {
  [MILESTONE_ID]: {
    id: MILESTONE_ID,
    applicantId: "applicant-A-pending",
    title: "Pengadaan bahan baku",
    dueDate: "2026-11-10",
    description: "Bukti pembelian bahan baku tahap pertama.",
    evidenceUrl: "https://example.com/bukti",
    status: "pending",
    submittedAt: "2026-11-04T00:00:00.000Z",
  },
};
