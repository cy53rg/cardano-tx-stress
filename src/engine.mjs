import { validateBuiltTx } from "./adapters.mjs";

/**
 * Delta-debugging reducer: shrinks a failing wallet's UTxOs while preserving
 * the exact failing constraint so reviewers get a minimal reproducible fixture.
 */
export function reduceFailingWallet(wallet, intent, adapter, targetConstraint) {
  let current = [...wallet.utxos];
  let changed = true;

  while (changed && current.length > 1) {
    changed = false;
    for (let i = 0; i < current.length; i += 1) {
      const candidateUtxos = current.filter((_, idx) => idx !== i);
      const res = adapter.build({ ...wallet, utxos: candidateUtxos }, intent);
      if (!res.ok && res.constraint === targetConstraint) {
        current = candidateUtxos;
        changed = true;
        break;
      }
    }
  }

  return {
    seed: wallet.seed,
    originalUtxoCount: wallet.utxos.length,
    reducedUtxoCount: current.length,
    utxos: current,
  };
}

/**
 * Search for an alternative valid coin selection using the original wallet
 * while preserving recipients, amounts, and script obligations.
 */
export function findAlternativeSelection(wallet, intent, maxCandidates = 200) {
  const sortedClean = [...wallet.utxos].sort((a, b) => {
    const aAssets = Object.keys(a.assets || {}).length;
    const bAssets = Object.keys(b.assets || {}).length;
    if (aAssets !== bAssets) return aAssets - bAssets;
    return b.lovelace - a.lovelace;
  });

  // Try single UTxOs first, then progressive clean subsets
  let attempts = 0;
  for (let size = 1; size <= Math.min(sortedClean.length, 6); size += 1) {
    const subset = sortedClean.slice(0, size);
    attempts += 1;
    const check = validateBuiltTx(wallet, subset, intent);
    if (check.ok) {
      return {
        found: true,
        classification: "AVOIDABLE_SELECTION_FAILURE",
        attempts,
        alternative: check,
      };
    }
    if (attempts >= maxCandidates) break;
  }

  const totalAda = wallet.utxos.reduce((s, u) => s + u.lovelace, 0);
  if (totalAda < intent.lovelace + 220_000) {
    return {
      found: false,
      classification: "INSUFFICIENT_FUNDS",
      attempts,
      alternative: null,
    };
  }

  return {
    found: false,
    classification: "INCONCLUSIVE",
    attempts,
    alternative: null,
  };
}

/**
 * Compare multiple transaction builder adapters across a wallet and intent,
 * emitting both human-readable diagnostics and a machine-readable CI report.
 */
export function compareBuilders(wallet, intent, adapters) {
  const results = adapters.map((adapter) => {
    const outcome = adapter.build(wallet, intent);
    if (outcome.ok) {
      return {
        adapter: adapter.name,
        status: "PASS",
        outcome,
        reducedFixture: null,
        alternativeAnalysis: null,
      };
    }

    const reducedFixture = reduceFailingWallet(wallet, intent, adapter, outcome.constraint);
    const alternativeAnalysis = findAlternativeSelection(wallet, intent);

    return {
      adapter: adapter.name,
      status: "FAIL",
      outcome,
      reducedFixture,
      alternativeAnalysis,
    };
  });

  return {
    seed: wallet.seed,
    intent,
    walletUtxoCount: wallet.utxos.length,
    summary: {
      passed: results.filter((r) => r.status === "PASS").length,
      failed: results.filter((r) => r.status === "FAIL").length,
    },
    results,
  };
}
