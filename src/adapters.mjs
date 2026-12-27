import { LEDGER_LIMITS, estimateValueSizeBytes } from "./generator.mjs";

/**
 * Validate a built transaction candidate against Cardano ledger constraints.
 */
export function validateBuiltTx(wallet, selectedInputs, intent) {
  const totalInLovelace = selectedInputs.reduce((sum, u) => sum + u.lovelace, 0);
  const fee = LEDGER_LIMITS.estimatedFeeLovelace;
  const requiredLovelace = intent.lovelace + fee;

  if (totalInLovelace < requiredLovelace) {
    return {
      ok: false,
      constraint: "INSUFFICIENT_FUNDS",
      reason: `Selected inputs total ${totalInLovelace} lovelace, need ${requiredLovelace}.`,
    };
  }

  // Merge native assets carried into change output
  const changeAssets = {};
  for (const u of selectedInputs) {
    for (const [unit, qty] of Object.entries(u.assets || {})) {
      changeAssets[unit] = (changeAssets[unit] || 0) + qty;
    }
  }
  for (const [unit, qty] of Object.entries(intent.assets || {})) {
    const avail = changeAssets[unit] || 0;
    if (avail < qty) {
      return {
        ok: false,
        constraint: "INSUFFICIENT_FUNDS",
        reason: `Missing required asset ${unit}: have ${avail}, need ${qty}.`,
      };
    }
    const left = avail - qty;
    if (left === 0) delete changeAssets[unit];
    else changeAssets[unit] = left;
  }

  // Check collateral for Plutus script intents
  if (intent.plutusScript) {
    const hasCollateral = wallet.utxos.some(
      (u) => Object.keys(u.assets || {}).length === 0 && u.lovelace >= LEDGER_LIMITS.minCollateralLovelace
    );
    if (!hasCollateral) {
      return {
        ok: false,
        constraint: "INSUFFICIENT_COLLATERAL",
        reason: "Plutus interaction requires a pure-ADA collateral UTxO of at least 5 ADA.",
      };
    }
  }

  const changeLovelace = totalInLovelace - requiredLovelace;
  const changeAssetCount = Object.keys(changeAssets).length;
  const minChangeAda = LEDGER_LIMITS.minUtxoLovelaceBase + changeAssetCount * 4_500;
  if (changeLovelace > 0 && changeLovelace < minChangeAda) {
    return {
      ok: false,
      constraint: "MIN_UTXO_ADA",
      reason: `Change output ${changeLovelace} lovelace is below min-UTxO threshold ${minChangeAda}.`,
    };
  }

  const changeValueSize = estimateValueSizeBytes(changeAssets);
  if (changeValueSize > LEDGER_LIMITS.maxValueSizeBytes) {
    return {
      ok: false,
      constraint: "VALUE_SIZE_LIMIT",
      reason: `Change output value size (${changeValueSize} bytes) exceeds maxValSize (${LEDGER_LIMITS.maxValueSizeBytes} bytes).`,
    };
  }

  const txSizeBytes =
    320 +
    selectedInputs.length * LEDGER_LIMITS.bytesPerInputBase +
    2 * LEDGER_LIMITS.bytesPerOutputBase +
    changeValueSize +
    estimateValueSizeBytes(intent.assets || {}) +
    (intent.plutusScript ? LEDGER_LIMITS.plutusScriptOverheadBytes : 0);

  if (txSizeBytes > LEDGER_LIMITS.maxTxSizeBytes) {
    return {
      ok: false,
      constraint: "TX_SIZE_LIMIT",
      reason: `Estimated tx size (${txSizeBytes} bytes) exceeds maxTxSize (${LEDGER_LIMITS.maxTxSizeBytes} bytes).`,
    };
  }

  return {
    ok: true,
    constraint: null,
    txSizeBytes,
    changeValueSize,
    inputCount: selectedInputs.length,
    selectedIds: selectedInputs.map((u) => `${u.txHash}#${u.outputIndex}`),
  };
}

/**
 * Adapter 1 (Mesh/Lucid-style naive largest-first ADA selector):
 * Picks largest lovelace inputs first regardless of unrelated token baggage.
 */
export const greedyLargestFirstAdapter = {
  name: "sdk-adapter-largest-first",
  build(wallet, intent) {
    const needed = intent.lovelace + LEDGER_LIMITS.estimatedFeeLovelace + LEDGER_LIMITS.minUtxoLovelaceBase;
    const sorted = [...wallet.utxos].sort((a, b) => b.lovelace - a.lovelace);
    const chosen = [];
    let acc = 0;
    for (const u of sorted) {
      chosen.push(u);
      acc += u.lovelace;
      if (acc >= needed) break;
    }
    return validateBuiltTx(wallet, chosen, intent);
  },
};

/**
 * Adapter 2 (Token-aware clean-first selector):
 * Prioritizes pure-ADA or low-asset UTxOs first, only pulling asset-bearing UTxOs when needed.
 */
export const tokenAwareCleanFirstAdapter = {
  name: "sdk-adapter-token-aware",
  build(wallet, intent) {
    const requiredAssets = Object.keys(intent.assets || {});
    const needed = intent.lovelace + LEDGER_LIMITS.estimatedFeeLovelace + LEDGER_LIMITS.minUtxoLovelaceBase;
    const chosen = [];
    const used = new Set();

    // First pull UTxOs holding explicitly requested native assets
    for (const unit of requiredAssets) {
      for (const u of wallet.utxos) {
        const key = `${u.txHash}#${u.outputIndex}`;
        if (!used.has(key) && (u.assets?.[unit] || 0) > 0) {
          chosen.push(u);
          used.add(key);
        }
      }
    }

    // Then sort remaining inputs by fewest unrelated assets first, largest lovelace second
    const remaining = wallet.utxos
      .filter((u) => !used.has(`${u.txHash}#${u.outputIndex}`))
      .sort((a, b) => {
        const aCount = Object.keys(a.assets || {}).length;
        const bCount = Object.keys(b.assets || {}).length;
        if (aCount !== bCount) return aCount - bCount;
        return b.lovelace - a.lovelace;
      });

    let acc = chosen.reduce((s, u) => s + u.lovelace, 0);
    for (const u of remaining) {
      if (acc >= needed) break;
      chosen.push(u);
      acc += u.lovelace;
    }

    return validateBuiltTx(wallet, chosen, intent);
  },
};
