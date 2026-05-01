import { useEffect, useState } from "react";
import { formatBaseUnits } from "../lib/rate";
import {
  buildClaimWithCrankOp,
  fetchAccountWithdrawals,
  readCurrentEpoch,
  type WithdrawalEntry,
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

interface RowProps {
  entry: WithdrawalEntry;
  currentEpoch: bigint;
  busy: boolean;
  onClaim: (seq: bigint) => void;
}

function ClaimRow({ entry, currentEpoch, busy, onClaim }: RowProps) {
  const eligibleEpoch = entry.requestedEpoch + UNBONDING_EPOCHS + 1n;
  const ready = currentEpoch >= eligibleEpoch;
  const epochsLeft = ready ? 0n : eligibleEpoch - currentEpoch;
  const secondsLeft = epochsLeft * EPOCH_LENGTH_BLOCKS * BLOCK_TIME_SECONDS;
  const minutesLeft = Number(secondsLeft) / 60;

  return (
    <li className="flex items-center justify-between rounded-md bg-bg/50 px-3 py-3 tabular-nums">
      <div className="space-y-0.5">
        <div className="text-sm text-ink">
          {formatBaseUnits(entry.solenOwed)} SOLEN
        </div>
        <div className="text-xs text-ink-mute">
          seq {entry.seq.toString()} · requested at epoch{" "}
          {entry.requestedEpoch.toString()}
        </div>
      </div>
      <div className="flex items-center gap-3">
        {ready ? (
          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-300">
            Ready
          </span>
        ) : (
          <span className="rounded-full bg-bg-section px-2 py-0.5 text-xs text-ink-dim">
            Unbonding · ~{minutesLeft.toFixed(0)} min
          </span>
        )}
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() => onClaim(entry.seq)}
          className="rounded-md bg-solen-500 px-3 py-1.5 text-xs font-medium text-bg hover:bg-solen-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Claim
        </button>
      </div>
    </li>
  );
}

export function ClaimsList({
  network,
  account,
}: {
  network: Network;
  account: string | null;
}) {
  const [entries, setEntries] = useState<WithdrawalEntry[] | null>(null);
  const [currentEpoch, setCurrentEpoch] = useState<bigint | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!account) {
      setEntries(null);
      return;
    }
    (async () => {
      try {
        const [items, epoch] = await Promise.all([
          fetchAccountWithdrawals(network, account),
          readCurrentEpoch(network),
        ]);
        if (!cancelled) {
          // Newest-first by seq.
          items.sort((a, b) => (a.seq < b.seq ? 1 : a.seq > b.seq ? -1 : 0));
          setEntries(items);
          setCurrentEpoch(epoch);
        }
      } catch (e) {
        if (!cancelled) setErr((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [network, account, refreshKey]);

  async function onClaim(seq: bigint) {
    if (!account) return;
    setBusy(true);
    setErr(null);
    try {
      const op = buildClaimWithCrankOp(network, account, seq);
      const r = await signAndSubmit<SubmitResult>(op);
      if (!r.accepted) {
        setErr(`mempool rejected: ${r.error ?? "(no error)"}`);
        return;
      }
      if (r.confirmed === false) {
        setErr(`pending — not confirmed within timeout`);
        return;
      }
      if (r.success === false) {
        setErr(`reverted on-chain: ${r.error ?? "(no error)"}`);
        return;
      }
      // Refresh on success.
      setRefreshKey((k) => k + 1);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!account) {
    return (
      <div className="rounded-xl bg-bg-card p-6 text-sm text-ink-dim">
        Connect a wallet to view your withdrawal claims.
      </div>
    );
  }

  if (entries === null) {
    return (
      <div className="rounded-xl bg-bg-card p-6 text-sm text-ink-dim">
        Loading claims…
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="rounded-xl bg-bg-card p-6 text-sm text-ink-dim">
        No pending withdrawals. Use the Unstake tab to start one.
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl bg-bg-card p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-ink">Pending claims</h2>
        <button
          type="button"
          onClick={() => setRefreshKey((k) => k + 1)}
          className="text-xs text-ink-dim hover:text-ink"
        >
          Refresh
        </button>
      </div>

      <ul className="space-y-2">
        {entries.map((e) => (
          <ClaimRow
            key={e.seq.toString()}
            entry={e}
            currentEpoch={currentEpoch ?? 0n}
            busy={busy}
            onClaim={onClaim}
          />
        ))}
      </ul>

      {err && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {err}
        </div>
      )}

      <p className="text-xs text-ink-mute">
        Claiming auto-cranks if the buffer is short — you'll see a single
        confirmation, but the op runs both `crank_undelegations` and
        `claim_withdrawal` atomically.
      </p>
    </div>
  );
}
