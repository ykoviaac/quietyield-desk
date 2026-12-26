import { useEffect, useMemo, useState } from "react";
import { fetchLiveAspSnapshot } from "./lib/aspClient";
import {
  AAVE_V3_PPUSDT_BASE_APY_BPS,
  PRIVACY_POOLS_V2_BNB,
  bscScanAddressUrl,
} from "./lib/contracts";
import {
  buildComplianceReceipt,
  createShieldedNote,
  decodePaymentRequest,
  deriveV2KeysFromSignature,
  encodePaymentRequest,
  projectPpUsdtYield,
  splitNotePrivately,
  type AspSnapshot,
  type ComplianceReceipt,
  type DerivedV2Keys,
  type PaymentRequestPayload,
  type ShieldedNote,
} from "./lib/v2Engine";

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
    };
  }
}

function downloadJson(filename: string, data: unknown) {
  const json = JSON.stringify(data, null, 2) + "\n";
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [keys, setKeys] = useState<DerivedV2Keys | null>(null);
  const [keyStatus, setKeyStatus] = useState<string>("");

  // Step 1: Private Payment Request
  const [invoiceId, setInvoiceId] = useState("INV-2026-042");
  const [invoiceAmount, setInvoiceAmount] = useState("2500");
  const [invoiceMemo, setInvoiceMemo] = useState("Q1 BNB Security & Smart Contract Retainer");
  const [shareUrl, setShareUrl] = useState("");
  const [incomingReq, setIncomingReq] = useState<PaymentRequestPayload | null>(null);

  // Step 2: Shielded Notes & Internal Split
  const [notes, setNotes] = useState<ShieldedNote[]>([]);
  const [splitPct, setSplitPct] = useState("30");
  const [subcontractorV2, setSubcontractorV2] = useState(
    "ppv2:bnb:9f82c1d4a7e3b605214879ca0f3e12d84567ab12"
  );
  const [subcontractorLabel, setSubcontractorLabel] = useState("Design Subcontractor");

  // Step 3: Aave v3 ppUSDT Yield
  const [yieldDays, setYieldDays] = useState("90");

  // Step 4: Live BNB 0xbow ASP Compliance
  const [asp, setAsp] = useState<AspSnapshot | null>(null);
  const [aspLoading, setAspLoading] = useState(false);
  const [aspError, setAspError] = useState("");
  const [receipt, setReceipt] = useState<ComplianceReceipt | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("pay");
    if (token) {
      const decoded = decodePaymentRequest(token);
      if (decoded) setIncomingReq(decoded);
    }
    void refreshAsp();
  }, []);

  async function refreshAsp() {
    setAspLoading(true);
    setAspError("");
    try {
      const snap = await fetchLiveAspSnapshot();
      setAsp(snap);
    } catch (err) {
      setAspError(err instanceof Error ? err.message : String(err));
    } finally {
      setAspLoading(false);
    }
  }

  async function handleDeriveWithWallet() {
    if (!window.ethereum) {
      setKeyStatus("No browser wallet detected — use Demo Signer below to test the full v2 flow.");
      return;
    }
    try {
      const accounts = (await window.ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];
      const addr = accounts[0];
      const msg = `QuietYield Desk :: Derive Privacy Pools v2 Keys on BNB Chain (chainId 56)\nAccount: ${addr}\nScope: Non-custodial local spending + nullifier derivation`;
      const sig = (await window.ethereum.request({
        method: "personal_sign",
        params: [msg, addr],
      })) as string;
      const derived = await deriveV2KeysFromSignature(addr, sig);
      setKeys(derived);
      setKeyStatus("Derived Privacy Pools v2 keys from live EIP-191 wallet signature (local only).");
    } catch (err) {
      setKeyStatus(`Wallet derivation canceled: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function handleDeriveDemo() {
    const demoWallet = "0xAgency0000000000000000000000000000002026";
    const demoSig = "0xdemo_eip191_signature_quietyield_bnb_privacy_pools_v2";
    const derived = await deriveV2KeysFromSignature(demoWallet, demoSig);
    setKeys(derived);
    setKeyStatus("Derived deterministic v2 keys via local Demo Signer (zero seed phrase stored).");
  }

  function handleCreatePaymentLink() {
    if (!keys) return;
    const amt = Number(invoiceAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const payload: PaymentRequestPayload = {
      v: 2,
      chain: "bsc",
      asset: "USDT",
      invoiceId: invoiceId.trim() || "INV-2026-001",
      amountUsdt: amt,
      memo: invoiceMemo.trim(),
      recipientV2: keys.v2ReceivingAddress,
      createdAt: new Date().toISOString(),
    };
    const token = encodePaymentRequest(payload);
    const url = `${window.location.origin}${window.location.pathname}?pay=${token}`;
    setShareUrl(url);
    setIncomingReq(payload);
  }

  async function handleShieldedDeposit() {
    const targetRecipient = incomingReq?.recipientV2 ?? keys?.v2ReceivingAddress;
    if (!targetRecipient) return;
    const amt = incomingReq?.amountUsdt ?? Number(invoiceAmount);
    const note = await createShieldedNote({
      ownerLabel: "Agency Treasury",
      recipientV2: targetRecipient,
      amountUsdt: amt,
      kind: "usdt",
      memo: incomingReq ? `Invoice ${incomingReq.invoiceId} settled via PoolVault` : invoiceMemo,
    });
    setNotes((prev) => [note, ...prev]);
  }

  async function handleInternalSplit(note: ShieldedNote) {
    const pct = Number(splitPct);
    const { spentSource, primaryNote, subcontractorNote } = await splitNotePrivately(
      note,
      pct,
      subcontractorV2.trim(),
      subcontractorLabel.trim() || "Subcontractor"
    );
    setNotes((prev) => [
      primaryNote,
      subcontractorNote,
      ...prev.map((n) => (n.id === note.id ? spentSource : n)),
    ]);
  }

  async function handleRouteToPpUsdt(note: ShieldedNote) {
    const yieldingNote = await createShieldedNote({
      ownerLabel: `${note.ownerLabel} · Aave v3`,
      recipientV2: note.recipientV2,
      amountUsdt: note.amountUsdt,
      kind: "ppUSDT",
      yieldApyBps: AAVE_V3_PPUSDT_BASE_APY_BPS,
      memo: `Routed privately into Aave v3 ppUSDT (${(AAVE_V3_PPUSDT_BASE_APY_BPS / 100).toFixed(2)}% APY)`,
    });
    setNotes((prev) => [
      yieldingNote,
      ...prev.map((n) => (n.id === note.id ? { ...n, status: "spent" as const } : n)),
    ]);
  }

  async function handleExportComplianceReceipt(note: ShieldedNote) {
    if (!asp) return;
    const built = await buildComplianceReceipt(asp, note);
    setReceipt(built);
    downloadJson(`quietyield-asp-receipt-${note.id}.json`, built);
  }

  const unspentUsdtNotes = useMemo(
    () => notes.filter((n) => n.kind === "usdt" && n.status === "unspent"),
    [notes]
  );
  const yieldingNotes = useMemo(
    () => notes.filter((n) => n.kind === "ppUSDT" && n.status === "yielding"),
    [notes]
  );
  const totalShieldedUsdt = useMemo(
    () => unspentUsdtNotes.reduce((s, n) => s + n.amountUsdt, 0),
    [unspentUsdtNotes]
  );
  const totalYieldingPpUsdt = useMemo(
    () => yieldingNotes.reduce((s, n) => s + n.amountUsdt, 0),
    [yieldingNotes]
  );
  const yieldProjection = useMemo(
    () =>
      projectPpUsdtYield(
        totalYieldingPpUsdt || totalShieldedUsdt || Number(invoiceAmount) || 0,
        AAVE_V3_PPUSDT_BASE_APY_BPS,
        Number(yieldDays) || 90
      ),
    [totalYieldingPpUsdt, totalShieldedUsdt, invoiceAmount, yieldDays]
  );

  return (
    <div className="wrap">
      <header className="hero">
        <div>
          <h1>QuietYield Desk</h1>
          <p>
            Private B2B invoicing, internal shielded payroll splits, Aave v3 <code>ppUSDT</code>{" "}
            yield routing, and live 0xbow ASP compliance proofs on BNB Chain.
          </p>
          <div className="pill-row">
            <span className="pill green">0xbow Privacy Pools v2</span>
            <span className="pill blue">BNB Chain (chainId 56)</span>
            <span className="pill">Zero Seed Phrases</span>
            <span className="pill">Non-Custodial ASP Proof</span>
          </div>
        </div>
        <div>
          <button className="btn" onClick={() => void refreshAsp()} disabled={aspLoading}>
            {aspLoading ? "Reading BNB Chain..." : "Refresh Live 0xbow ASP"}
          </button>
        </div>
      </header>

      <div className="grid">
        {/* STEP 1: Wallet-Signature Derived Keys + Payment Request */}
        <section className="card card-wide">
          <div className="card-head">
            <h2>1. Wallet-Derived v2 Keys &amp; Private Payment Request</h2>
            <span className="step-tag">Feature 1 of 4</span>
          </div>
          <p className="muted">
            Derive deterministic Privacy Pools v2 spending &amp; nullifier keys directly from a
            wallet signature (no extra seed phrase), then mint a shareable Private Payment Request
            link for your B2B client.
          </p>
          <div className="row">
            <button className="btn btn-primary" onClick={() => void handleDeriveWithWallet()}>
              Sign with Browser Wallet
            </button>
            <button className="btn" onClick={() => void handleDeriveDemo()}>
              Use Local Demo Signer
            </button>
          </div>
          {keyStatus && <div className="banner ok">{keyStatus}</div>}
          {keys && (
            <>
              <div className="metrics">
                <div className="metric">
                  <span>Signer Wallet</span>
                  <code>{keys.walletAddress.slice(0, 14)}...</code>
                </div>
                <div className="metric">
                  <span>v2 Receiving Address</span>
                  <code>{keys.v2ReceivingAddress.slice(0, 26)}...</code>
                </div>
                <div className="metric">
                  <span>Local Spending Key</span>
                  <code>{keys.spendingKeyHex.slice(0, 16)}... (in-memory)</code>
                </div>
              </div>

              <div className="row">
                <label>
                  Invoice ID
                  <input value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} />
                </label>
                <label>
                  Amount (USDT)
                  <input
                    type="number"
                    min="1"
                    value={invoiceAmount}
                    onChange={(e) => setInvoiceAmount(e.target.value)}
                  />
                </label>
                <label>
                  Private Memo
                  <input value={invoiceMemo} onChange={(e) => setInvoiceMemo(e.target.value)} />
                </label>
                <button className="btn btn-primary" onClick={handleCreatePaymentLink}>
                  Generate Private Payment Link
                </button>
              </div>
              {shareUrl && (
                <div className="banner">
                  <strong>Shareable v2 Payment Request:</strong> <code>{shareUrl}</code>
                </div>
              )}
            </>
          )}
        </section>

        {/* STEP 2: Shielded Deposit + Internal Private Split */}
        <section className="card">
          <div className="card-head">
            <h2>2. Shielded USDT Deposit &amp; Internal Split</h2>
            <span className="step-tag">Feature 2 of 4</span>
          </div>
          <p className="muted">
            Client settles the invoice into <code>PoolVault</code>. Split the shielded note
            internally with a subcontractor — zero public on-chain amount or recipient link.
          </p>
          <div className="row">
            <button
              className="btn btn-primary"
              disabled={!keys && !incomingReq}
              onClick={() => void handleShieldedDeposit()}
            >
              Settle Invoice ({incomingReq?.amountUsdt ?? invoiceAmount} USDT) into PoolVault
            </button>
          </div>
          <div className="row">
            <label>
              Subcontractor Split (%)
              <input
                type="number"
                min="1"
                max="99"
                value={splitPct}
                onChange={(e) => setSplitPct(e.target.value)}
              />
            </label>
            <label>
              Subcontractor Label
              <input
                value={subcontractorLabel}
                onChange={(e) => setSubcontractorLabel(e.target.value)}
              />
            </label>
          </div>
          <div className="row">
            <label>
              Subcontractor v2 Address
              <input
                value={subcontractorV2}
                onChange={(e) => setSubcontractorV2(e.target.value)}
              />
            </label>
          </div>
          {unspentUsdtNotes.length > 0 && (
            <div className="row">
              <button
                className="btn"
                onClick={() => void handleInternalSplit(unspentUsdtNotes[0])}
              >
                Split Latest Note ({unspentUsdtNotes[0].amountUsdt} USDT → {100 - Number(splitPct)}%
                / {splitPct}%)
              </button>
            </div>
          )}
        </section>

        {/* STEP 3: Private Aave v3 ppUSDT Yield */}
        <section className="card">
          <div className="card-head">
            <h2>3. Private Aave v3 ppUSDT Yield Route</h2>
            <span className="step-tag">Feature 3 of 4</span>
          </div>
          <p className="muted">
            Route idle shielded USDT directly into Privacy Pools v2 Aave v3 <code>ppUSDT</code>{" "}
            yield notes without exposing your agency&apos;s main treasury wallet.
          </p>
          <div className="row">
            <label>
              Treasury Horizon (Days)
              <input
                type="number"
                min="1"
                max="365"
                value={yieldDays}
                onChange={(e) => setYieldDays(e.target.value)}
              />
            </label>
            <button
              className="btn btn-primary"
              disabled={unspentUsdtNotes.length === 0}
              onClick={() => void handleRouteToPpUsdt(unspentUsdtNotes[0])}
            >
              1-Click Route to ppUSDT
            </button>
          </div>
          <div className="metrics">
            <div className="metric">
              <span>Shielded USDT</span>
              <strong>${totalShieldedUsdt.toLocaleString()}</strong>
            </div>
            <div className="metric">
              <span>Yielding ppUSDT</span>
              <strong>${totalYieldingPpUsdt.toLocaleString()}</strong>
            </div>
            <div className="metric">
              <span>Est. {yieldDays}d Yield (6.4% APY)</span>
              <strong>+${yieldProjection.earnedUsdt.toLocaleString()}</strong>
            </div>
          </div>
        </section>

        {/* STEP 4: Live 0xbow ASP Compliance Check */}
        <section className="card card-wide">
          <div className="card-head">
            <h2>4. Live 0xbow ASP Compliance Proof (BNB Mainnet RPC)</h2>
            <span className="step-tag">Feature 4 of 4</span>
          </div>
          <p className="muted">
            Reads live 0xbow Privacy Pools v2 contracts on BNB Chain mainnet to verify{" "}
            <code>PoolVault.aspRegistry()</code>, <code>ASPRegistry.latestASPRoot()</code>, and{" "}
            <code>latestIPFSCID()</code>, then exports a SHA-256 compliance receipt with zero
            counterparty disclosure.
          </p>
          {aspError && <div className="banner">{aspError}</div>}
          {asp && (
            <div className="metrics">
              <div className="metric">
                <span>BNB Block</span>
                <strong>#{asp.blockNumber.toLocaleString()}</strong>
              </div>
              <div className="metric">
                <span>PoolVault → ASPRegistry</span>
                <strong>{asp.vaultMatchesRegistry ? "VERIFIED MATCH" : "MISMATCH"}</strong>
              </div>
              <div className="metric">
                <span>Latest ASP Root</span>
                <code>{asp.latestASPRoot.slice(0, 18)}...</code>
              </div>
              <div className="metric">
                <span>ASP IPFS CID</span>
                <code>{asp.latestIPFSCID.slice(0, 18)}...</code>
              </div>
            </div>
          )}

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Contract</th>
                  <th>BNB Chain Address</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>PoolVault</td>
                  <td>
                    <a
                      href={bscScanAddressUrl(PRIVACY_POOLS_V2_BNB.PoolVault)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <code>{PRIVACY_POOLS_V2_BNB.PoolVault}</code>
                    </a>
                  </td>
                  <td>{asp?.vaultMatchesRegistry ? "Live · Linked to ASPRegistry" : "Checking..."}</td>
                </tr>
                <tr>
                  <td>Entrypoint</td>
                  <td>
                    <a
                      href={bscScanAddressUrl(PRIVACY_POOLS_V2_BNB.Entrypoint)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <code>{PRIVACY_POOLS_V2_BNB.Entrypoint}</code>
                    </a>
                  </td>
                  <td>{asp ? `Live Proxy (${asp.entrypointCodeBytes} bytes)` : "Checking..."}</td>
                </tr>
                <tr>
                  <td>ASPRegistry</td>
                  <td>
                    <a
                      href={bscScanAddressUrl(PRIVACY_POOLS_V2_BNB.ASPRegistry)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <code>{PRIVACY_POOLS_V2_BNB.ASPRegistry}</code>
                    </a>
                  </td>
                  <td>{asp ? "Live · Root + IPFS CID Active" : "Checking..."}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {notes.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Note</th>
                    <th>Owner</th>
                    <th>Asset</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Commitment</th>
                    <th>Compliance Proof</th>
                  </tr>
                </thead>
                <tbody>
                  {notes.map((n) => (
                    <tr key={n.id}>
                      <td><code>{n.id}</code></td>
                      <td>{n.ownerLabel}</td>
                      <td>{n.kind === "ppUSDT" ? "ppUSDT (Aave v3)" : "USDT"}</td>
                      <td>${n.amountUsdt.toLocaleString()}</td>
                      <td>{n.status}</td>
                      <td><code>{n.commitment.slice(0, 14)}...</code></td>
                      <td>
                        <button
                          className="btn"
                          disabled={!asp}
                          onClick={() => void handleExportComplianceReceipt(n)}
                        >
                          Export ASP Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {receipt && (
            <div className="banner ok">
              Downloaded <code>quietyield-asp-receipt-{receipt.noteSummary.noteId}.json</code> ·
              SHA-256: <code>{receipt.integrity.receiptHash.slice(0, 24)}...</code> · ASP Root:{" "}
              <code>{receipt.aspProof.latestASPRoot.slice(0, 18)}...</code>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
