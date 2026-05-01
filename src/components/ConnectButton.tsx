import { useState } from "react";
import { connectWallet, isSolenInstalled } from "../lib/wallet";

export function ConnectButton({
  account,
  onConnect,
}: {
  account: string | null;
  onConnect: (a: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!isSolenInstalled()) {
    return (
      <a
        href="https://chromewebstore.google.com/detail/solenbrowser"
        target="_blank"
        rel="noreferrer"
        className="rounded-md border border-solen-500 px-4 py-2 text-sm text-solen-100 hover:bg-solen-900"
      >
        Install Solen wallet
      </a>
    );
  }

  if (account) {
    const short = `${account.slice(0, 6)}…${account.slice(-4)}`;
    return (
      <div className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-zinc-300">
        {short}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            const a = await connectWallet();
            onConnect(a);
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
        className="rounded-md bg-solen-500 px-4 py-2 text-sm font-medium text-white hover:bg-solen-400 disabled:opacity-50"
      >
        {busy ? "Connecting…" : "Connect wallet"}
      </button>
      {err && <span className="text-xs text-red-400">{err}</span>}
    </div>
  );
}
