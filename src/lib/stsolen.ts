/**
 * stSOLEN contract interaction helpers — RPC calls, op builders, view reads.
 *
 * All argument byte layouts match the on-chain contract dispatcher exactly
 * (see `examples/contracts/stsolen/src/lib.rs` in the solen repo). UserOp
 * shapes match what `window.solen.signAndSubmit` expects from solenbrowser.
 */

import type { Network } from "./networks";
import type { ExchangeRate } from "./rate";

const MIN_FEE_RESERVE = 10_000n;

// ── Hex helpers ──────────────────────────────────────────────────────

export function hexToBytes(hex: string): number[] {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0) throw new Error("odd-length hex");
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 2) {
    out.push(parseInt(clean.substring(i, i + 2), 16));
  }
  return out;
}

export function bytesToHex(bytes: number[] | Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Pack a u128 little-endian into 16 bytes. */
function u128LE(v: bigint): number[] {
  if (v < 0n) throw new Error("u128 must be non-negative");
  const out: number[] = new Array(16);
  let x = v;
  for (let i = 0; i < 16; i++) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  return out;
}

/** Pack a u64 little-endian into 8 bytes. */
function u64LE(v: bigint): number[] {
  if (v < 0n) throw new Error("u64 must be non-negative");
  const out: number[] = new Array(8);
  let x = v;
  for (let i = 0; i < 8; i++) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  return out;
}

/** Decode a u128 little-endian from a hex prefix (32 hex chars). */
function decodeU128LE(hex: string): bigint {
  if (hex.length < 32) return 0n;
  let v = 0n;
  for (let i = 30; i >= 0; i -= 2) {
    v = (v << 8n) | BigInt(parseInt(hex.substring(i, i + 2), 16));
  }
  return v;
}

// ── RPC ──────────────────────────────────────────────────────────────

interface JsonRpcResponse<T> {
  result?: T;
  error?: { code: number; message: string };
}

async function rpc<T>(
  network: Network,
  method: string,
  params: unknown[],
): Promise<T> {
  const resp = await fetch(network.rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!resp.ok) throw new Error(`RPC ${method} HTTP ${resp.status}`);
  const json = (await resp.json()) as JsonRpcResponse<T>;
  if (json.error) {
    throw new Error(`RPC ${method}: ${json.error.code} ${json.error.message}`);
  }
  return json.result as T;
}

interface ViewResult {
  success: boolean;
  return_data: string;
  gas_used: number;
  error: string | null;
}

/** Read a contract view method via `solen_callView`. Returns hex bytes. */
async function callView(
  network: Network,
  method: string,
  argsHex: string | null = null,
): Promise<string> {
  if (!network.stsolenAddress) throw new Error("stSOLEN not deployed on this network");
  const params: unknown[] = [network.stsolenAddress, method];
  if (argsHex !== null) params.push(argsHex);
  const result = await rpc<ViewResult>(network, "solen_callView", params);
  if (!result.success) {
    throw new Error(`view ${method} failed: ${result.error ?? "(no error)"}`);
  }
  return result.return_data ?? "";
}

// ── Reads ────────────────────────────────────────────────────────────

/** Returns `(total_pooled_solen, total_supply)` as BigInts. */
export async function readExchangeRate(network: Network): Promise<ExchangeRate> {
  const data = await callView(network, "exchange_rate");
  if (data.length < 64) {
    throw new Error(`exchange_rate returned ${data.length / 2} bytes; expected 32`);
  }
  return {
    pool: decodeU128LE(data.substring(0, 32)),
    supply: decodeU128LE(data.substring(32, 64)),
  };
}

/** Returns the caller's stSOLEN balance (base units). */
export async function readStsolenBalance(
  network: Network,
  accountHex: string,
): Promise<bigint> {
  const data = await callView(
    network,
    "balance_of",
    accountHex.replace(/^0x/, ""),
  );
  return decodeU128LE(data);
}

/** Returns whether deposits/withdrawals are paused (0 or 1). */
export async function readPaused(network: Network): Promise<boolean> {
  const data = await callView(network, "paused");
  if (data.length < 2) return false;
  return parseInt(data.substring(0, 2), 16) === 1;
}

/** Decode a u64 little-endian from a hex prefix (16 hex chars). */
function decodeU64LE(hex: string): bigint {
  if (hex.length < 16) return 0n;
  let v = 0n;
  for (let i = 14; i >= 0; i -= 2) {
    v = (v << 8n) | BigInt(parseInt(hex.substring(i, i + 2), 16));
  }
  return v;
}

/** Current chain epoch — derived from chain height (100 blocks per epoch). */
export async function readCurrentEpoch(network: Network): Promise<bigint> {
  const status = await rpc<{ height: number }>(network, "solen_chainStatus", []);
  return BigInt(status.height) / 100n;
}

/** A single decoded withdrawal-queue entry. */
export interface WithdrawalEntry {
  seq: bigint;
  account: string; // 64-char hex
  solenOwed: bigint;
  requestedEpoch: bigint;
}

/** Read a queue entry by `seq`. Returns null when tombstoned (already claimed) or never assigned. */
export async function readWithdrawalAt(
  network: Network,
  seq: bigint,
): Promise<WithdrawalEntry | null> {
  const data = await callView(network, "withdrawal_at", bytesToHex(u64LE(seq)));
  if (data.length < 112) return null; // 56 bytes = 112 hex; tombstone returns ""
  const account = data.substring(0, 64);
  const solenOwed = decodeU128LE(data.substring(64, 96));
  const requestedEpoch = decodeU64LE(data.substring(96, 112));
  return { seq, account, solenOwed, requestedEpoch };
}

/** Returns the count of unclaimed queue entries belonging to `accountHex`. */
export async function readPendingWithdrawalsOf(
  network: Network,
  accountHex: string,
): Promise<bigint> {
  const data = await callView(
    network,
    "pending_withdrawals_of",
    accountHex.replace(/^0x/, ""),
  );
  return decodeU64LE(data);
}

/**
 * Fetch this account's `withdrawal_requested` events from the indexer, then
 * verify each is still unclaimed by reading `withdrawal_at(seq)`.
 *
 * Pragmatic v1 approach: pull recent events globally, filter client-side by
 * data prefix (the caller is the first 32 bytes). Works at our event volume;
 * paginate via `offset` later if needed.
 *
 * Event data layout: `caller[32] || stsolen_burned[16] || seq[8] || eligible_epoch[8]`.
 */
export async function fetchAccountWithdrawals(
  network: Network,
  accountHex: string,
  limit = 200,
): Promise<WithdrawalEntry[]> {
  const stsolenAddr = network.stsolenAddress;
  if (!stsolenAddr) return [];
  const target = accountHex.replace(/^0x/, "").toLowerCase();
  const url = `${network.explorerUrl}/api/events?limit=${limit}`;
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`indexer GET /api/events: HTTP ${resp.status}`);
  const events = (await resp.json()) as Array<{
    block_height: number;
    emitter: string;
    topic: string;
    data: string;
  }>;

  const seqs: bigint[] = [];
  for (const ev of events) {
    if (ev.topic !== "withdrawal_requested") continue;
    if (ev.data.length < 128) continue;
    const callerHex = ev.data.substring(0, 64).toLowerCase();
    if (callerHex !== target) continue;
    const seq = decodeU64LE(ev.data.substring(96, 112));
    if (!seqs.some((s) => s === seq)) seqs.push(seq);
  }

  // Confirm each still exists on-chain (not yet claimed).
  const entries = await Promise.all(seqs.map((s) => readWithdrawalAt(network, s)));
  return entries.filter((e): e is WithdrawalEntry => e !== null);
}

// ── Operation builders ──────────────────────────────────────────────

export interface UserOperation {
  sender: number[];
  nonce: number;
  actions: unknown[];
  max_fee: number;
  signature: number[];
}

/**
 * Build a deposit UserOp: `Transfer(stSOLEN, amount) + Call(stSOLEN, "deposit", &[])`.
 *
 * Caller signs via `window.solen.signAndSubmit`. Sender / nonce are filled
 * by the wallet, so we leave them as zeros here.
 */
export function buildDepositOp(
  network: Network,
  senderHex: string,
  amount: bigint,
  maxFee = 1_000_000,
): UserOperation {
  if (!network.stsolenAddress) throw new Error("stSOLEN not deployed on this network");
  const target = hexToBytes(network.stsolenAddress);
  return {
    sender: hexToBytes(senderHex.replace(/^0x/, "")),
    nonce: 0, // wallet overrides via solen_getNextNonce
    actions: [
      { Transfer: { to: target, amount: Number(amount) } },
      { Call: { target, method: "deposit", args: [] } },
    ],
    max_fee: maxFee,
    signature: [],
  };
}

/**
 * Build a request_withdrawal UserOp:
 * `Call(stSOLEN, "request_withdrawal", stsolen_burn[16])`.
 */
export function buildRequestWithdrawalOp(
  network: Network,
  senderHex: string,
  stsolenBurn: bigint,
  maxFee = 1_000_000,
): UserOperation {
  if (!network.stsolenAddress) throw new Error("stSOLEN not deployed on this network");
  const target = hexToBytes(network.stsolenAddress);
  return {
    sender: hexToBytes(senderHex.replace(/^0x/, "")),
    nonce: 0,
    actions: [
      {
        Call: {
          target,
          method: "request_withdrawal",
          args: u128LE(stsolenBurn),
        },
      },
    ],
    max_fee: maxFee,
    signature: [],
  };
}

/**
 * Build a `claim_withdrawal(seq[8])` UserOp. Caller is responsible for
 * pairing this with a crank_undelegations op when the buffer is short — see
 * the integration plan §"Auto-crank on claim".
 */
export function buildClaimOp(
  network: Network,
  senderHex: string,
  seq: bigint,
  maxFee = 1_000_000,
): UserOperation {
  if (!network.stsolenAddress) throw new Error("stSOLEN not deployed on this network");
  const target = hexToBytes(network.stsolenAddress);
  return {
    sender: hexToBytes(senderHex.replace(/^0x/, "")),
    nonce: 0,
    actions: [
      { Call: { target, method: "claim_withdrawal", args: u64LE(seq) } },
    ],
    max_fee: maxFee,
    signature: [],
  };
}

export function buildCrankOp(
  network: Network,
  senderHex: string,
  maxFee = 1_000_000,
): UserOperation {
  if (!network.stsolenAddress) throw new Error("stSOLEN not deployed on this network");
  const target = hexToBytes(network.stsolenAddress);
  return {
    sender: hexToBytes(senderHex.replace(/^0x/, "")),
    nonce: 0,
    actions: [{ Call: { target, method: "crank_undelegations", args: [] } }],
    max_fee: maxFee,
    signature: [],
  };
}

/**
 * Build a 2-action op: `crank_undelegations` then `claim_withdrawal(seq)`.
 *
 * The crank action runs first — its WASM queues `STAKING_ADDRESS:withdraw`,
 * which fully drains (with native_transfers and pending_calls) before the
 * second action's WASM begins. By the time `claim_withdrawal` reads
 * `withdrawal_buffer`, the matured pull has already topped it up.
 *
 * Idempotent: when nothing is pending and nothing's matured, the crank is a
 * no-op. Worst case is a few thousand wasted gas units per claim — cheap
 * insurance vs. a UX flow that asks the user to "click crank first".
 */
export function buildClaimWithCrankOp(
  network: Network,
  senderHex: string,
  seq: bigint,
  maxFee = 2_000_000,
): UserOperation {
  if (!network.stsolenAddress) throw new Error("stSOLEN not deployed on this network");
  const target = hexToBytes(network.stsolenAddress);
  return {
    sender: hexToBytes(senderHex.replace(/^0x/, "")),
    nonce: 0,
    actions: [
      { Call: { target, method: "crank_undelegations", args: [] } },
      { Call: { target, method: "claim_withdrawal", args: u64LE(seq) } },
    ],
    max_fee: maxFee,
    signature: [],
  };
}

export { MIN_FEE_RESERVE };
