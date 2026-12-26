import { describe, expect, it } from "vitest";
import {
  buildComplianceReceipt,
  createShieldedNote,
  decodePaymentRequest,
  deriveV2KeysFromSignature,
  encodePaymentRequest,
  projectPpUsdtYield,
  splitNotePrivately,
  type AspSnapshot,
} from "../src/lib/v2Engine";
import { PRIVACY_POOLS_V2_BNB } from "../src/lib/contracts";

describe("QuietYield Desk — Privacy Pools v2 Engine", () => {
  it("derives deterministic v2 spending, nullifier, and receiving keys from a wallet signature", async () => {
    const a = await deriveV2KeysFromSignature(
      "0xAgency0000000000000000000000000000002026",
      "0xsig_1234"
    );
    const b = await deriveV2KeysFromSignature(
      "0xagency0000000000000000000000000000002026",
      "0xsig_1234"
    );
    expect(a.spendingKeyHex).toBe(b.spendingKeyHex);
    expect(a.nullifierKeyHex).toBe(b.nullifierKeyHex);
    expect(a.v2ReceivingAddress).toBe(b.v2ReceivingAddress);
    expect(a.v2ReceivingAddress.startsWith("ppv2:bnb:")).toBe(true);
  });

  it("encodes and decodes Private Payment Request links cleanly and rejects malformed tokens", () => {
    const token = encodePaymentRequest({
      v: 2,
      chain: "bsc",
      asset: "USDT",
      invoiceId: "INV-99",
      amountUsdt: 4200,
      memo: "Q1 Retainer",
      recipientV2: "ppv2:bnb:1234567890abcdef1234567890abcdef12345678",
      createdAt: "2026-12-26T18:00:00.000Z",
    });
    const decoded = decodePaymentRequest(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.invoiceId).toBe("INV-99");
    expect(decoded?.amountUsdt).toBe(4200);
    expect(decodePaymentRequest("not-valid-base64")).toBeNull();
  });

  it("conserves exact USDT value during internal private split and marks source spent", async () => {
    const source = await createShieldedNote({
      ownerLabel: "Agency",
      recipientV2: "ppv2:bnb:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      amountUsdt: 2500,
    });
    const { spentSource, primaryNote, subcontractorNote } = await splitNotePrivately(
      source,
      30,
      "ppv2:bnb:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      "Subcontractor"
    );
    expect(spentSource.status).toBe("spent");
    expect(primaryNote.amountUsdt).toBe(1750);
    expect(subcontractorNote.amountUsdt).toBe(750);
    expect(primaryNote.amountUsdt + subcontractorNote.amountUsdt).toBe(source.amountUsdt);
    expect(primaryNote.commitment).not.toBe(subcontractorNote.commitment);
  });

  it("rejects splitting an already-spent note or invalid percentage", async () => {
    const source = await createShieldedNote({
      ownerLabel: "Agency",
      recipientV2: "ppv2:bnb:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      amountUsdt: 1000,
    });
    await expect(
      splitNotePrivately({ ...source, status: "spent" }, 20, "ppv2:bnb:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb")
    ).rejects.toThrow();
    await expect(
      splitNotePrivately(source, 100, "ppv2:bnb:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb")
    ).rejects.toThrow();
  });

  it("calculates Aave v3 ppUSDT yield projection accurately", () => {
    const res = projectPpUsdtYield(10000, 640, 365);
    expect(res.principalUsdt).toBe(10000);
    expect(res.earnedUsdt).toBe(640);
    expect(res.totalUsdt).toBe(10640);
  });

  it("builds a SHA-256 ASP compliance receipt with zero counterparty address disclosure", async () => {
    const note = await createShieldedNote({
      ownerLabel: "Agency · Aave v3",
      recipientV2: "ppv2:bnb:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      amountUsdt: 1750,
      kind: "ppUSDT",
    });
    const asp: AspSnapshot = {
      chainId: 56,
      rpcUrl: "https://bsc-dataseed.binance.org",
      blockNumber: 45000000,
      poolVaultAddress: PRIVACY_POOLS_V2_BNB.PoolVault,
      entrypointAddress: PRIVACY_POOLS_V2_BNB.Entrypoint,
      aspRegistryAddress: PRIVACY_POOLS_V2_BNB.ASPRegistry,
      vaultMatchesRegistry: true,
      latestASPRoot: "0x1faf94efa4b14eca98fe54a25cb94f875a15753875fcfd22473a0ed845f15a37",
      latestIPFSCID: "bafybeicvumcgr546b3atxot5jqkvxubyszwe7ctshrkzfzrgvsge2fzeeu",
      entrypointCodeBytes: 141,
      checkedAt: "2026-12-26T18:00:00.000Z",
    };
    const receipt = await buildComplianceReceipt(asp, note);
    expect(receipt.schema).toBe("quietyield.asp-compliance-receipt.v1");
    expect(receipt.aspProof.vaultVerified).toBe(true);
    expect(receipt.aspProof.counterpartyAddressesDisclosed).toBe(false);
    expect(receipt.integrity.receiptHash).toMatch(/^[0-9a-f]{64}$/);
  });
});
