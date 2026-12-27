#!/usr/bin/env node
import {
  compareBuilders,
  generateSeededWallet,
  greedyLargestFirstAdapter,
  tokenAwareCleanFirstAdapter,
} from "./index.mjs";

const args = process.argv.slice(2);
const seedIdx = args.indexOf("--seed");
const seed = seedIdx !== -1 && args[seedIdx + 1] ? Number(args[seedIdx + 1]) : 42;

const wallet = generateSeededWallet({
  seed,
  utxoCount: 12,
  maxAssetsPerUtxo: 140,
  includeCleanAdaUtxo: true,
  includeCollateral: true,
});

const intent = {
  recipient: "addr_test1_recipient_demo",
  lovelace: 5_000_000,
  assets: {},
  plutusScript: true,
};

const report = compareBuilders(wallet, intent, [
  greedyLargestFirstAdapter,
  tokenAwareCleanFirstAdapter,
]);

console.log(JSON.stringify(report, null, 2));
