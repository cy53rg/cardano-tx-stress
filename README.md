# cardano-tx-stress

Seeded Cardano wallet generator, automatic failure reducer (delta-debugging shrinker), alternative coin-selection solver, and multi-SDK transaction builder comparator built by **MeshFrontLab** for the Cardano DevX Bounty Program (`alwaystrueio/devx-bounties#23`).

## What It Solves

A Cardano wallet can hold plenty of ADA for a payment yet still fail transaction building because naive coin selection pulls in fragmented inputs carrying hundreds of unrelated native tokens, breaching ledger `maxTxSize` (`16,384` bytes) or `maxValSize` (`5,000` bytes).

`cardano-tx-stress` provides:
1. **Repeatable Seeded Wallet Generator (`src/generator.mjs`)**: Deterministically varies UTxO fragmentation, ADA distribution, native assets/NFTs, pure-ADA collateral UTxOs, and proximity to ledger size limits.
2. **Extensible Multi-SDK Adapters (`src/adapters.mjs`)**: Clean adapter contract with two reference adapters (`greedy-largest-first` and `token-aware-clean-first`) supporting ADA payments, native asset transfers, and Plutus script interactions.
3. **Failure Discovery, Reduction & Classification (`src/engine.mjs`)**: Automatically discovers failures, shrinks failing wallets to minimal reproducible JSON fixtures, classifies constraints (`TX_SIZE_LIMIT`, `VALUE_SIZE_LIMIT`, `MIN_UTXO_ADA`, `INSUFFICIENT_COLLATERAL`, `INSUFFICIENT_FUNDS`, `INCONCLUSIVE`), and finds valid alternative selections from the original wallet.
4. **CLI & CI Comparator (`src/cli.mjs`)**: Emits both human-readable diagnostics and machine-readable JSON CI reports.

## Quick Start

```bash
npm test
npm run demo
```

## License

MIT
