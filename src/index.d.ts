export interface WalletUtxo {
  txHash: string;
  outputIndex: number;
  address: string;
  lovelace: number;
  assets: Record<string, number>;
}

export interface StressWallet {
  seed: number;
  utxos: WalletUtxo[];
}

export interface TxIntent {
  recipient: string;
  lovelace: number;
  assets?: Record<string, number>;
  plutusScript?: boolean;
}

export interface BuilderAdapter {
  name: string;
  build(wallet: StressWallet, intent: TxIntent): Record<string, unknown>;
}

export declare function generateSeededWallet(options?: {
  seed?: number;
  utxoCount?: number;
  maxAssetsPerUtxo?: number;
  includeCleanAdaUtxo?: boolean;
  includeCollateral?: boolean;
}): StressWallet;

export declare const greedyLargestFirstAdapter: BuilderAdapter;
export declare const tokenAwareCleanFirstAdapter: BuilderAdapter;

export declare function reduceFailingWallet(
  wallet: StressWallet,
  intent: TxIntent,
  adapter: BuilderAdapter,
  targetConstraint: string
): {
  seed: number;
  originalUtxoCount: number;
  reducedUtxoCount: number;
  utxos: WalletUtxo[];
};

export declare function findAlternativeSelection(
  wallet: StressWallet,
  intent: TxIntent,
  maxCandidates?: number
): {
  found: boolean;
  classification: "AVOIDABLE_SELECTION_FAILURE" | "INSUFFICIENT_FUNDS" | "INCONCLUSIVE";
  attempts: number;
  alternative: Record<string, unknown> | null;
};

export declare function compareBuilders(
  wallet: StressWallet,
  intent: TxIntent,
  adapters: BuilderAdapter[]
): Record<string, unknown>;
