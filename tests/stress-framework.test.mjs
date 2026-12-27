import assert from "node:assert/strict";
import test from "node:test";
import {
  compareBuilders,
  generateSeededWallet,
  greedyLargestFirstAdapter,
  tokenAwareCleanFirstAdapter,
} from "../src/index.mjs";

test("seeded wallet generation is repeatable across identical seeds", () => {
  const w1 = generateSeededWallet({ seed: 101 });
  const w2 = generateSeededWallet({ seed: 101 });
  assert.deepEqual(w1, w2);
});

test("detects avoidable VALUE_SIZE_LIMIT failure in greedy adapter, reduces fixture, and finds valid alternative", () => {
  const wallet = generateSeededWallet({
    seed: 42,
    utxoCount: 12,
    maxAssetsPerUtxo: 150,
    includeCleanAdaUtxo: true,
    includeCollateral: true,
  });
  // Force one heavy UTxO to hold >115 unrelated tokens so greedy selection breaches maxValSize
  const poisonAssets = {};
  for (let i = 0; i < 130; i += 1) {
    poisonAssets[`pol99${i}.asset${i}`] = 1;
  }
  wallet.utxos[0].lovelace = 95_000_000;
  wallet.utxos[0].assets = poisonAssets;

  const intent = {
    recipient: "addr_test1_demo",
    lovelace: 5_000_000,
    assets: {},
    plutusScript: true,
  };

  const report = compareBuilders(wallet, intent, [
    greedyLargestFirstAdapter,
    tokenAwareCleanFirstAdapter,
  ]);

  const greedy = report.results.find((r) => r.adapter === "sdk-adapter-largest-first");
  const clean = report.results.find((r) => r.adapter === "sdk-adapter-token-aware");

  assert.equal(greedy.status, "FAIL");
  assert.equal(greedy.outcome.constraint, "VALUE_SIZE_LIMIT");
  assert.ok(greedy.reducedFixture.reducedUtxoCount < greedy.reducedFixture.originalUtxoCount);
  assert.equal(greedy.alternativeAnalysis.found, true);
  assert.equal(greedy.alternativeAnalysis.classification, "AVOIDABLE_SELECTION_FAILURE");

  assert.equal(clean.status, "PASS");
  assert.equal(clean.outcome.ok, true);
});

test("distinguishes true INSUFFICIENT_FUNDS from avoidable selection failures", () => {
  const wallet = generateSeededWallet({ seed: 7, utxoCount: 3, includeCleanAdaUtxo: false });
  const intent = {
    recipient: "addr_test1_demo",
    lovelace: 999_000_000_000,
    assets: {},
  };

  const report = compareBuilders(wallet, intent, [greedyLargestFirstAdapter]);
  assert.equal(report.results[0].status, "FAIL");
  assert.equal(report.results[0].outcome.constraint, "INSUFFICIENT_FUNDS");
  assert.equal(report.results[0].alternativeAnalysis.classification, "INSUFFICIENT_FUNDS");
});

test("flags INSUFFICIENT_COLLATERAL on Plutus interaction when no pure-ADA collateral exists", () => {
  const wallet = generateSeededWallet({
    seed: 9,
    utxoCount: 4,
    includeCleanAdaUtxo: false,
    includeCollateral: false,
  });
  // Ensure every UTxO has at least one token so none is valid pure-ADA collateral
  for (const u of wallet.utxos) {
    u.assets = { "pol01.nft": 1 };
  }
  const intent = {
    recipient: "addr_test1_plutus",
    lovelace: 2_000_000,
    assets: {},
    plutusScript: true,
  };

  const report = compareBuilders(wallet, intent, [tokenAwareCleanFirstAdapter]);
  assert.equal(report.results[0].status, "FAIL");
  assert.equal(report.results[0].outcome.constraint, "INSUFFICIENT_COLLATERAL");
});
