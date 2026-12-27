/**
 * Deterministic PRNG (Mulberry32) for repeatable seeded Cardano wallet generation.
 */
export function createSeededRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LEDGER_LIMITS = {
  maxTxSizeBytes: 16_384,
  maxValueSizeBytes: 5_000,
  minUtxoLovelaceBase: 1_000_000,
  minCollateralLovelace: 5_000_000,
  estimatedFeeLovelace: 220_000,
  bytesPerAssetInValue: 44,
  bytesPerInputBase: 42,
  bytesPerOutputBase: 68,
  plutusScriptOverheadBytes: 1_400,
};

/**
 * Estimate CBOR byte size of a multi-asset value map.
 */
export function estimateValueSizeBytes(assets) {
  const assetCount = Object.keys(assets || {}).length;
  return 12 + assetCount * LEDGER_LIMITS.bytesPerAssetInValue;
}

/**
 * Generate a deterministic stress-test wallet with fragmented UTxOs, token-heavy
 * "poison" inputs, pure-ADA collateral candidates, and multi-address distribution.
 */
export function generateSeededWallet(options = {}) {
  const seed = options.seed ?? 42;
  const rng = createSeededRng(seed);
  const utxoCount = options.utxoCount ?? 12;
  const maxAssetsPerUtxo = options.maxAssetsPerUtxo ?? 140;
  const includeCleanAdaUtxo = options.includeCleanAdaUtxo ?? true;
  const includeCollateral = options.includeCollateral ?? true;

  const utxos = [];

  // Token-heavy UTxOs that carry large ADA + many unrelated native assets (classic coin-selection trap)
  const heavyCount = Math.max(2, Math.floor(utxoCount * 0.4));
  for (let i = 0; i < heavyCount; i += 1) {
    const assetCount = Math.max(40, Math.floor(rng() * maxAssetsPerUtxo));
    const assets = {};
    for (let a = 0; a < assetCount; a += 1) {
      const policy = `pol${String(i).padStart(2, "0")}${String(a).padStart(4, "0")}`;
      assets[`${policy}.tok${a}`] = Math.max(1, Math.floor(rng() * 500));
    }
    utxos.push({
      txHash: `heavy_${seed}_${String(i).padStart(3, "0")}`,
      outputIndex: i,
      address: `addr_test1_wallet_${i % 3}`,
      lovelace: 25_000_000 + Math.floor(rng() * 50_000_000),
      assets,
    });
  }

  // Fragmented small ADA UTxOs
  const remaining = Math.max(1, utxoCount - heavyCount - (includeCleanAdaUtxo ? 1 : 0) - (includeCollateral ? 1 : 0));
  for (let i = 0; i < remaining; i += 1) {
    utxos.push({
      txHash: `frag_${seed}_${String(i).padStart(3, "0")}`,
      outputIndex: i,
      address: `addr_test1_wallet_${i % 3}`,
      lovelace: 1_500_000 + Math.floor(rng() * 2_500_000),
      assets: {},
    });
  }

  // Clean pure-ADA UTxO (makes selection avoidable if builder avoids token-heavy inputs)
  if (includeCleanAdaUtxo) {
    utxos.push({
      txHash: `clean_${seed}_000`,
      outputIndex: 0,
      address: "addr_test1_wallet_0",
      lovelace: 20_000_000,
      assets: {},
    });
  }

  // Pure-ADA collateral UTxO
  if (includeCollateral) {
    utxos.push({
      txHash: `collat_${seed}_000`,
      outputIndex: 0,
      address: "addr_test1_wallet_0",
      lovelace: 5_000_000,
      assets: {},
    });
  }

  return {
    seed,
    utxos,
  };
}
