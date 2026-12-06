
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  computeTrustScore,
  levelOf,
  type TrustScoreInput,
} from "../src/trustScore.ts";

const fullInput: TrustScoreInput = {
  education: {
    financePassed: true,
    marketingPassed: true,
  },
  proposal: {
    description: "A".repeat(150),
    category: "F&B",
    targetEth: 10,
  },
  legalVerified: true,
  milestoneReports: [
    {
      due: true,
      evidenceSubmitted: true,
      approved: true,
    },
  ],
  funding: {
    raisedEth: 10,
    investorCount: 80,
  },
  wallet: {
    confirmedTransactions: 5,
  },
};

test("Trust Score v2 memiliki enam faktor dengan total bobot 100", () => {
  const result = computeTrustScore(fullInput);

  assert.equal(result.factors.length, 6);
  assert.equal(
    result.factors.reduce((sum, factor) => sum + factor.max, 0),
    100,
  );

  assert.deepEqual(
    result.factors.map((factor) => factor.max),
    [25, 15, 20, 20, 15, 5],
  );
});

test("Seluruh faktor maksimal menghasilkan skor 100", () => {
  const result = computeTrustScore(fullInput);

  assert.equal(result.score, 100);
  assert.equal(result.level, "Excellent");
});

test("Kepatuhan milestone menghitung laporan yang disetujui dan menunggu persetujuan", () => {
  const input: TrustScoreInput = {
    ...fullInput,
    milestoneReports: [
      {
        due: true,
        evidenceSubmitted: true,
        approved: true,
      },
      {
        due: true,
        evidenceSubmitted: true,
        approved: false,
      },
    ],
  };

  const result = computeTrustScore(input);
  const milestone = result.factors.find(
    (factor) => factor.key === "milestoneCompliance",
  );

  assert.ok(milestone);
  assert.equal(milestone.score, 15);
  assert.equal(milestone.max, 20);
});

test("Proposal tanpa edukasi, legalitas, pendanaan, atau riwayat transaksi mendapat skor rendah", () => {
  const input: TrustScoreInput = {
    education: {
      financePassed: false,
      marketingPassed: false,
    },
    proposal: {
      description: "",
      category: "",
      targetEth: 0,
    },
    legalVerified: false,
    milestoneReports: [
      {
        due: true,
        evidenceSubmitted: false,
        approved: false,
      },
    ],
    funding: {
      raisedEth: 0,
      investorCount: 0,
    },
    wallet: {
      confirmedTransactions: 0,
    },
  };

  const result = computeTrustScore(input);

  assert.equal(result.score, 0);
  assert.equal(result.level, "Low");
});

test("Kategori Trust Score mengikuti batas yang ditentukan", () => {
  assert.equal(levelOf(90), "Excellent");
  assert.equal(levelOf(75), "Good");
  assert.equal(levelOf(50), "Average");
  assert.equal(levelOf(49), "Low");
});
