import { useState } from "react";
import { ConnectButton } from "./components/ConnectButton";
import { Stats } from "./components/Stats";
import { StakeForm } from "./components/StakeForm";
import { UnstakeForm } from "./components/UnstakeForm";
import { ClaimsList } from "./components/ClaimsList";
import { DEFAULT_NETWORK } from "./lib/networks";

type Tab = "stake" | "unstake" | "claims";

export default function App() {
  const [account, setAccount] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("stake");
  const network = DEFAULT_NETWORK;

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-8">
      <header className="mb-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Solen"
            className="h-11 w-11 rounded-md"
          />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              stSOLEN
            </h1>
            <p className="text-sm text-ink-dim">
              Liquid staking for Solen
            </p>
          </div>
        </div>
        <ConnectButton account={account} onConnect={setAccount} />
      </header>

      <section className="mb-5 rounded-xl border border-ink-mute/20 bg-bg-card/40 p-5">
        <p className="text-sm leading-relaxed text-ink-dim">
          Stake your{" "}
          <span className="font-mono text-ink">SOLEN</span> to earn validator
          rewards without locking it for long periods. You receive{" "}
          <span className="font-mono text-solen-500">stSOLEN</span> — a
          transferable token whose value in SOLEN grows as the staking pool
          earns rewards.
        </p>
        <ol className="mt-4 grid grid-cols-1 gap-3 text-xs text-ink-dim sm:grid-cols-3">
          <li className="flex gap-2">
            <span className="font-bold text-solen-500">1.</span>
            <span>
              <span className="text-ink">Deposit SOLEN</span>, receive stSOLEN
              at the current exchange rate.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="font-bold text-solen-500">2.</span>
            <span>
              <span className="text-ink">Hold or transfer</span> stSOLEN —
              its SOLEN-backing grows as validators earn rewards.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="font-bold text-solen-500">3.</span>
            <span>
              <span className="text-ink">Unstake when ready</span> — 7-epoch
              unbonding (~24 min), then claim from the queue.
            </span>
          </li>
        </ol>
      </section>

      <Stats network={network} account={account} />

      <nav className="mb-4 flex gap-1 rounded-lg bg-bg-card p-1">
        {(["stake", "unstake", "claims"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-3 py-2 text-sm font-medium capitalize transition ${
              tab === t
                ? "bg-bg-section text-ink"
                : "text-ink-dim hover:text-ink"
            }`}
          >
            {t}
          </button>
        ))}
      </nav>

      <main className="flex-1">
        {tab === "stake" && <StakeForm network={network} account={account} />}
        {tab === "unstake" && (
          <UnstakeForm network={network} account={account} />
        )}
        {tab === "claims" && (
          <ClaimsList network={network} account={account} />
        )}
      </main>

      <footer className="mt-8 space-y-1 text-xs text-ink-mute">
        <div>
          Contract:{" "}
          <span className="font-mono">
            {network.stsolenAddress?.slice(0, 12)}…
            {network.stsolenAddress?.slice(-8)}
          </span>
        </div>
        <div>
          Need to exit faster than the unbonding window? Trade stSOLEN/SOLEN
          on solenswap (when listed).
        </div>
      </footer>
    </div>
  );
}
