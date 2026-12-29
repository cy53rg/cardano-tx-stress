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

export interface PqCapabilities {
  nodeVersion: string;
  opensslVersion: string;
  nativeMlKem768: boolean;
  nativeMlDsa65: boolean;
  nativeSlhDsa: boolean;
  wotsSha256: true;
}

export interface PqPayloadBudgetResult {
  bytes: number;
  fitsCookie: boolean;
  fitsHttpHeader: boolean;
  fitsCardanoTx: boolean;
  withinBudget: boolean;
}

export interface PqReadinessReport {
  address: string | null;
  chain: string;
  score: number;
  pqReadiness: "PASS" | "WARN" | "FAIL";
  findings: Array<{ severity: "warn" | "error"; code: string; message: string }>;
  recommendations: string[];
  milestones: Record<string, unknown>;
}

export declare function detectPqCapabilities(): PqCapabilities;
export declare function generateWotsKeyPair(seed?: Buffer): Record<string, unknown>;
export declare function signWots(message: Buffer | string, keyPair: Record<string, unknown>): Record<string, unknown>;
export declare function verifyWots(message: Buffer | string, sigObj: Record<string, unknown>): boolean;
export declare function generateHybridSigningKeys(): Record<string, unknown>;
export declare function signHybridWotsReceipt(payload: unknown, edPrivateKey: unknown, wotsKeyPair: Record<string, unknown>): Record<string, unknown>;
export declare function verifyHybridWotsReceipt(signed: Record<string, unknown>, edPublicKey: unknown, expectedWotsPublicKey?: string): boolean;
export declare function signHybridMlDsaReceipt(payload: unknown, edPrivateKey: unknown, mlDsaPrivateKey: unknown): Record<string, unknown>;
export declare function verifyHybridMlDsaReceipt(signed: Record<string, unknown>, edPublicKey: unknown, mlDsaPublicKey: unknown): boolean;
export declare function encryptHybridHndl(plaintext: Buffer | string, recipientX25519Pub: unknown, recipientMlKemPub: unknown): Record<string, unknown>;
export declare function decryptHybridHndl(envelope: Record<string, unknown>, recipientX25519Priv: unknown, recipientMlKemPriv: unknown): Buffer;
export declare function evaluatePqReadiness(input?: Record<string, unknown>): PqReadinessReport;
export declare function checkPqPayloadBudget(envelope: unknown, maxBytes?: number): PqPayloadBudgetResult;
