import { useEffect, useState } from "react";
import {
  formatBaseUnits,
  parseBaseUnits,
  previewMint,
  type ExchangeRate,
} from "../lib/rate";
import { buildDepositOp, readExchangeRate, readPaused } from "../lib/stsolen";
import { signAndSubmit } from "../lib/wallet";
import type { Network } from "../lib/networks";

interface SubmitResult {
  accepted: boolean;
  confirmed?: boolean;
  success?: boolean;
  tx_hash?: string;
  error?: string | null;
}

export function StakeForm({
  network,
  account,
}: {
  network: Network;
  account: string | null;
}) {
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState<ExchangeRate | null>(null);
  const [paused, setPaused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Refresh rate + pause flag on mount and after each submission.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [r, p] = await Promise.all([
          readExchangeRate(network),
          readPaused(network),
        ]);
        if (!cancelled) {
          setRate(r);
          setPaused(p);
        }
      } catch (e) {
        if (!cancelled) setErr(`read failed: ${(e as Error).message}`);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [network, result]);

  let amountBase: bigint = 0n;
  let parseError: string | null = null;
  if (amount.trim() !== "") {
    try {
      amountBase = parseBaseUnits(amount);
    } catch (e) {
      parseError = (e as Error).message;
    }
  }
  const mintPreview = rate ? previewMint(amountBase, rate) : 0n;

  const ratioLine = rate
    ? rate.supply === 0n
      ? "1 stSOLEN = 1 SOLEN (initial rate)"
      : `1 SOLEN = ${formatBaseUnits(
          (10n ** 8n * rate.supply) / rate.pool,
        )} stSOLEN`
    : "loading rate…";

  async function onSubmit() {
    if (!account || !rate) return;
    setSubmitting(true);
    setErr(null);
    setResult(null);
    try {
      const op = buildDepositOp(network, account, amountBase);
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
    parseError === null &&
    !submitting;

  return (
    <div className="space-y-4 rounded-xl bg-zinc-900 p-6">
      {paused && (
        <div className="rounded-md border border-yellow-500/40 bg-yellow-500/10 px-3 py-2 text-sm text-yellow-200">
          Deposits are paused. Existing balances and SRC-20 transfers are
          unaffected.
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs uppercase tracking-wider text-zinc-400">
          Amount (SOLEN)
        </label>
        <input
          inputMode="decimal"
          autoComplete="off"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          disabled={paused || submitting}
          className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-lg tabular-nums focus:border-solen-500 focus:outline-none disabled:opacity-50"
        />
        {parseError && (
          <span className="mt-1 block text-xs text-red-400">{parseError}</span>
        )}
      </div>

      <div className="space-y-1 rounded-md bg-zinc-950/50 p-3 text-sm tabular-nums">
        <div className="flex justify-between text-zinc-400">
          <span>You'll receive</span>
          <span className="text-zinc-100">
            {formatBaseUnits(mintPreview)} stSOLEN
          </span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>Rate</span>
          <span>{ratioLine}</span>
        </div>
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
            ? "Connect wallet to stake"
            : paused
              ? "Paused"
              : "Stake"}
      </button>

      {err && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {err}
        </div>
      )}

      {result?.confirmed && result.success && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          Staked. tx{" "}
          <span className="font-mono text-xs">
            {result.tx_hash?.slice(0, 12)}…
          </span>
        </div>
      )}
    </div>
  );
}
