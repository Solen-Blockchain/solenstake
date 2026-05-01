import { useEffect, useState } from "react";
import {
  backingValue,
  formatBaseUnits,
  type ExchangeRate,
} from "../lib/rate";
import { readExchangeRate, readStsolenBalance } from "../lib/stsolen";
import type { Network } from "../lib/networks";

function Cell({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg bg-bg-card px-4 py-3">
      <div className="text-[10px] font-medium uppercase tracking-wider text-ink-mute">
        {label}
      </div>
      <div className="font-mono text-lg tabular-nums text-ink">{value}</div>
      {sub && <div className="text-xs text-ink-dim">{sub}</div>}
    </div>
  );
}

export function Stats({
  network,
  account,
}: {
  network: Network;
  account: string | null;
}) {
  const [rate, setRate] = useState<ExchangeRate | null>(null);
  const [bal, setBal] = useState<bigint | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await readExchangeRate(network);
        if (!cancelled) setRate(r);
      } catch {
        /* swallow — Stats is best-effort */
      }
      if (account) {
        try {
          const b = await readStsolenBalance(network, account);
          if (!cancelled) setBal(b);
        } catch {
          /* swallow */
        }
      } else if (!cancelled) {
        setBal(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [network, account]);

  // 1 stSOLEN expressed in SOLEN (8 decimals).
  const ratePerStsolen =
    rate && rate.supply > 0n
      ? formatBaseUnits((10n ** 8n * rate.pool) / rate.supply)
      : "1.00000000";

  const totalStaked = rate ? `${formatBaseUnits(rate.pool)} SOLEN` : "—";
  const totalSupply = rate ? `${formatBaseUnits(rate.supply)} stSOLEN` : "—";

  const yourBacking =
    bal !== null && rate ? formatBaseUnits(backingValue(bal, rate)) : null;
  const yourStsolen = bal !== null ? formatBaseUnits(bal) : null;

  return (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Cell label="Rate" value={`${ratePerStsolen} SOLEN`} sub="per stSOLEN" />
      <Cell label="Total staked" value={totalStaked} sub={`Supply ${totalSupply}`} />
      {account ? (
        <>
          <Cell
            label="Your stSOLEN"
            value={yourStsolen ?? "—"}
            sub={yourBacking ? `≈ ${yourBacking} SOLEN` : undefined}
          />
          <Cell
            label="Your backing"
            value={yourBacking ? `${yourBacking} SOLEN` : "—"}
            sub="redemption value"
          />
        </>
      ) : (
        <div className="col-span-2 flex items-center justify-center rounded-lg border border-dashed border-ink-mute/30 px-4 py-3 text-xs text-ink-dim">
          Connect a wallet to see your position
        </div>
      )}
    </div>
  );
}
