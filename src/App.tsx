import { useState } from "react";
import { ConnectButton } from "./components/ConnectButton";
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
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
            stSOLEN
          </h1>
          <p className="text-sm text-zinc-400">
            Stake SOLEN. Earn validator rewards. Stay liquid.
          </p>
        </div>
        <ConnectButton account={account} onConnect={setAccount} />
      </header>

      <nav className="mb-4 flex gap-1 rounded-lg bg-zinc-900 p-1">
        {(["stake", "unstake", "claims"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-3 py-2 text-sm font-medium capitalize transition ${
              tab === t
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400 hover:text-zinc-200"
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

      <footer className="mt-8 space-y-1 text-xs text-zinc-500">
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
