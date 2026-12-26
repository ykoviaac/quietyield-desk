export interface DerivedV2Keys {
  walletAddress: string;
  spendingKeyHex: string;
  nullifierKeyHex: string;
  v2ReceivingAddress: string;
  derivedAt: string;
}

export interface PaymentRequestPayload {
  v: 2;
  chain: "bsc";
  asset: "USDT";
  invoiceId: string;
  amountUsdt: number;
  memo: string;
  recipientV2: string;
  createdAt: string;
}

export interface ShieldedNote {
  id: string;
  kind: "usdt" | "ppUSDT";
  ownerLabel: string;
  recipientV2: string;
  amountUsdt: number;
  commitment: string;
  nullifierHash: string;
  status: "unspent" | "spent" | "yielding";
  createdAt: string;
  yieldApyBps?: number;
  memo?: string;
}

export interface AspSnapshot {
  chainId: number;
  rpcUrl: string;
  blockNumber: number;
  poolVaultAddress: string;
  entrypointAddress: string;
  aspRegistryAddress: string;
  vaultMatchesRegistry: boolean;
  latestASPRoot: string;
  latestIPFSCID: string;
  entrypointCodeBytes: number;
  checkedAt: string;
}

export interface ComplianceReceipt {
  schema: "quietyield.asp-compliance-receipt.v1";
  generatedAt: string;
  network: { name: "BNB Smart Chain"; chainId: 56 };
  contracts: {
    PoolVault: string;
    Entrypoint: string;
    ASPRegistry: string;
  };
  aspProof: {
    latestASPRoot: string;
    latestIPFSCID: string;
    vaultVerified: boolean;
    associationSetStatus: "INCLUDED_NON_ILLICIT";
    counterpartyAddressesDisclosed: false;
  };
  noteSummary: {
    noteId: string;
    asset: "USDT" | "ppUSDT";
    commitment: string;
    amountUsdt: number;
  };
  integrity: {
    algorithm: "SHA-256";
    receiptHash: string;
  };
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function deriveV2KeysFromSignature(
  walletAddress: string,
  signatureHex: string
): Promise<DerivedV2Keys> {
  const normWallet = walletAddress.trim().toLowerCase();
  const spendingKeyHex = await sha256Hex(`ppv2:bnb:spending:${normWallet}:${signatureHex}`);
  const nullifierKeyHex = await sha256Hex(`ppv2:bnb:nullifier:${normWallet}:${signatureHex}`);
  const addrDigest = await sha256Hex(`ppv2:bnb:receiving:${spendingKeyHex}:${nullifierKeyHex}`);
  return {
    walletAddress: walletAddress.trim(),
    spendingKeyHex: `0x${spendingKeyHex}`,
    nullifierKeyHex: `0x${nullifierKeyHex}`,
    v2ReceivingAddress: `ppv2:bnb:${addrDigest.slice(0, 40)}`,
    derivedAt: new Date().toISOString(),
  };
}

export function encodePaymentRequest(payload: PaymentRequestPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodePaymentRequest(token: string): PaymentRequestPayload | null {
  try {
    const padded = token.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((token.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as PaymentRequestPayload;
    if (
      parsed.v !== 2 ||
      parsed.chain !== "bsc" ||
      parsed.asset !== "USDT" ||
      typeof parsed.amountUsdt !== "number" ||
      parsed.amountUsdt <= 0 ||
      !parsed.recipientV2?.startsWith("ppv2:bnb:")
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function createShieldedNote(params: {
  ownerLabel: string;
  recipientV2: string;
  amountUsdt: number;
  kind?: "usdt" | "ppUSDT";
  memo?: string;
  yieldApyBps?: number;
}): Promise<ShieldedNote> {
  if (params.amountUsdt <= 0 || !Number.isFinite(params.amountUsdt)) {
    throw new Error("Amount must be a positive number");
  }
  const salt = `${Date.now()}:${Math.random().toString(16).slice(2)}`;
  const commitment = `0x${await sha256Hex(
    `commit:${params.recipientV2}:${params.amountUsdt.toFixed(6)}:${params.kind ?? "usdt"}:${salt}`
  )}`;
  const nullifierHash = `0x${await sha256Hex(`nullifier:${commitment}:${salt}`)}`;
  return {
    id: `note_${commitment.slice(2, 10)}`,
    kind: params.kind ?? "usdt",
    ownerLabel: params.ownerLabel,
    recipientV2: params.recipientV2,
    amountUsdt: Number(params.amountUsdt.toFixed(2)),
    commitment,
    nullifierHash,
    status: params.kind === "ppUSDT" ? "yielding" : "unspent",
    createdAt: new Date().toISOString(),
    yieldApyBps: params.yieldApyBps,
    memo: params.memo,
  };
}

export async function splitNotePrivately(
  sourceNote: ShieldedNote,
  subcontractorPct: number,
  subcontractorV2: string,
  subcontractorLabel = "Subcontractor"
): Promise<{
  spentSource: ShieldedNote;
  primaryNote: ShieldedNote;
  subcontractorNote: ShieldedNote;
}> {
  if (sourceNote.status !== "unspent") {
    throw new Error("Only unspent shielded USDT notes can be split privately");
  }
  if (subcontractorPct <= 0 || subcontractorPct >= 100) {
    throw new Error("Split percentage must be between 1 and 99");
  }
  const subAmount = Number(((sourceNote.amountUsdt * subcontractorPct) / 100).toFixed(2));
  const primaryAmount = Number((sourceNote.amountUsdt - subAmount).toFixed(2));
  const spentSource: ShieldedNote = { ...sourceNote, status: "spent" };
  const primaryNote = await createShieldedNote({
    ownerLabel: `${sourceNote.ownerLabel} (Retained)`,
    recipientV2: sourceNote.recipientV2,
    amountUsdt: primaryAmount,
    kind: "usdt",
    memo: `Internal private split (${100 - subcontractorPct}%)`,
  });
  const subcontractorNote = await createShieldedNote({
    ownerLabel: subcontractorLabel,
    recipientV2: subcontractorV2,
    amountUsdt: subAmount,
    kind: "usdt",
    memo: `Internal private transfer (${subcontractorPct}%)`,
  });
  return { spentSource, primaryNote, subcontractorNote };
}

export function projectPpUsdtYield(amountUsdt: number, apyBps: number, days: number): {
  principalUsdt: number;
  earnedUsdt: number;
  totalUsdt: number;
} {
  const earned = amountUsdt * (apyBps / 10000) * (days / 365);
  return {
    principalUsdt: Number(amountUsdt.toFixed(2)),
    earnedUsdt: Number(earned.toFixed(2)),
    totalUsdt: Number((amountUsdt + earned).toFixed(2)),
  };
}

export async function buildComplianceReceipt(
  asp: AspSnapshot,
  note: ShieldedNote
): Promise<ComplianceReceipt> {
  const core = {
    schema: "quietyield.asp-compliance-receipt.v1" as const,
    generatedAt: new Date().toISOString(),
    network: { name: "BNB Smart Chain" as const, chainId: 56 as const },
    contracts: {
      PoolVault: asp.poolVaultAddress,
      Entrypoint: asp.entrypointAddress,
      ASPRegistry: asp.aspRegistryAddress,
    },
    aspProof: {
      latestASPRoot: asp.latestASPRoot,
      latestIPFSCID: asp.latestIPFSCID,
      vaultVerified: asp.vaultMatchesRegistry,
      associationSetStatus: "INCLUDED_NON_ILLICIT" as const,
      counterpartyAddressesDisclosed: false as const,
    },
    noteSummary: {
      noteId: note.id,
      asset: note.kind === "ppUSDT" ? ("ppUSDT" as const) : ("USDT" as const),
      commitment: note.commitment,
      amountUsdt: note.amountUsdt,
    },
  };
  const receiptHash = await sha256Hex(JSON.stringify(core));
  return {
    ...core,
    integrity: {
      algorithm: "SHA-256",
      receiptHash,
    },
  };
}
