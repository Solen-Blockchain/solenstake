import { useEffect, useState } from "react";
import {
  formatBaseUnits,
  parseBaseUnits,
  previewOwed,
  type ExchangeRate,
} from "../lib/rate";
import {
  buildRequestWithdrawalOp,
  readCurrentEpoch,
  readExchangeRate,
  readPaused,
  readStsolenBalance,
} from "../lib/stsolen";
import { signAndSubmit } from "../lib/wallet";
import type { Network } from "../lib/networks";

const UNBONDING_EPOCHS = 7n;
const EPOCH_LENGTH_BLOCKS = 100n;
const BLOCK_TIME_SECONDS = 2n;

interface SubmitResult {
  accepted: boolean;
  confirmed?: boolean;
  success?: boolean;
  tx_hash?: string;
  error?: string | null;
}

export function UnstakeForm({
  network,
  account,
}: {
  network: Network;
  account: string | null;
}) {
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState<ExchangeRate | null>(null);
  const [paused, setPaused] = useState(false);
  const [stsolenBal, setStsolenBal] = useState<bigint | null>(null);
  const [currentEpoch, setCurrentEpoch] = useState<bigint | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [r, p, e] = await Promise.all([
          readExchangeRate(network),
          readPaused(network),
          readCurrentEpoch(network),
        ]);
        if (!cancelled) {
          setRate(r);
          setPaused(p);
          setCurrentEpoch(e);
        }
      } catch (e) {
        if (!cancelled) setErr(`read failed: ${(e as Error).message}`);
      }
      if (account && !cancelled) {
        try {
          const bal = await readStsolenBalance(network, account);
          if (!cancelled) setStsolenBal(bal);
        } catch (e) {
          if (!cancelled) setErr(`balance read failed: ${(e as Error).message}`);
        }
      } else if (!cancelled) {
        setStsolenBal(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [network, account, result]);

  let amountBase: bigint = 0n;
  let parseError: string | null = null;
  if (amount.trim() !== "") {
    try {
      amountBase = parseBaseUnits(amount);
    } catch (e) {
      parseError = (e as Error).message;
    }
  }
  const insufficient =
    stsolenBal !== null && amountBase > 0n && amountBase > stsolenBal;

  const owedPreview = rate ? previewOwed(amountBase, rate) : 0n;
  const eligibleEpoch =
    currentEpoch !== null ? currentEpoch + UNBONDING_EPOCHS + 1n : null;
  const epochsToWait = UNBONDING_EPOCHS + 1n;
  const secondsToWait =
    epochsToWait * EPOCH_LENGTH_BLOCKS * BLOCK_TIME_SECONDS;
  const minutesToWait = Number(secondsToWait) / 60;

  async function onSubmit() {
    if (!account || !rate) return;
    setSubmitting(true);
    setErr(null);
    setResult(null);
    try {
      const op = buildRequestWithdrawalOp(network, account, amountBase);
      const r = await signAndSubmit<SubmitResult>(op);
      setResult(r);
      if (r.accepted && r.confirmed && r.success) {
        setAmount("");
      } else if (!r.accepted) {
        setErr(`mempool rejected: ${r.error ?? "(no error)"}`);
      } else if (r.confirmed === false) {
        setErr(`pending — not confirmed within timeout`);
      } else if (r.success === false) {
        setErr(`reverted on-chain: ${r.error ?? "(no error)"}`);
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit =
    !!account &&
    !!rate &&
    !paused &&
    amountBase > 0n &&
    !insufficient &&
    parseError === null &&
    !submitting;

  function setMax() {
    if (stsolenBal !== null) setAmount(formatBaseUnits(stsolenBal));
  }

  return (
    <div className="space-y-4 rounded-xl bg-zinc-900 p-6">
      {paused && (
        <div className="rounded-md border border-yellow-500/40 bg-yellow-500/10 px-3 py-2 text-sm text-yellow-200">
          Withdrawal requests are paused. Existing claims and SRC-20 transfers
          remain available.
        </div>
      )}

      <div className="flex items-end justify-between gap-2">
        <div className="flex-1">
          <label className="mb-1 block text-xs uppercase tracking-wider text-zinc-400">
            Amount (stSOLEN)
          </label>
          <input
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            disabled={paused || submitting || !account}
            className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-lg tabular-nums focus:border-solen-500 focus:outline-none disabled:opacity-50"
          />
        </div>
        <button
          type="button"
          onClick={setMax}
          disabled={!account || stsolenBal === null}
          className="rounded-md bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
        >
          Max
        </button>
      </div>
      {parseError && (
        <span className="block text-xs text-red-400">{parseError}</span>
      )}
      {insufficient && (
        <span className="block text-xs text-red-400">
          Insufficient stSOLEN balance
        </span>
      )}

      <div className="space-y-1 rounded-md bg-zinc-950/50 p-3 text-sm tabular-nums">
        <div className="flex justify-between text-zinc-400">
          <span>Available</span>
          <span className="text-zinc-100">
            {stsolenBal !== null
              ? `${formatBaseUnits(stsolenBal)} stSOLEN`
              : account
                ? "loading…"
                : "connect wallet"}
          </span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>You'll receive</span>
          <span className="text-zinc-100">
            {formatBaseUnits(owedPreview)} SOLEN
          </span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>Eligible at epoch</span>
          <span className="text-zinc-100">
            {eligibleEpoch !== null ? eligibleEpoch.toString() : "—"} (~
            {minutesToWait.toFixed(0)} min)
          </span>
        </div>
      </div>

      <div className="rounded-md border border-zinc-700/50 bg-zinc-950/30 px-3 py-2 text-xs text-zinc-400">
        Once submitted, your stSOLEN is burned immediately and the SOLEN owed
        is locked at today's rate. After the unbonding window, claim it from
        the Claims tab.
      </div>

      <button
        type="button"
        onClick={onSubmit}
        disabled={!canSubmit}
        className="w-full rounded-md bg-solen-500 py-3 text-sm font-medium text-white transition hover:bg-solen-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting
          ? "Submitting…"
          : !account
            ? "Connect wallet to unstake"
            : paused
              ? "Paused"
              : insufficient
                ? "Insufficient balance"
                : "Request withdrawal"}
      </button>

      {err && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {err}
        </div>
      )}

      {result?.confirmed && result.success && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          Withdrawal queued. tx{" "}
          <span className="font-mono text-xs">
            {result.tx_hash?.slice(0, 12)}…
          </span>
        </div>
      )}
    </div>
  );
}
