/**
 * Thin wrapper around `window.solen` from solenbrowser.
 *
 * The extension exposes `connect()` (request access) and
 * `signAndSubmit(operation)` (signs + submits a UserOperation). We never
 * touch the user's keys directly — all signing happens in the extension.
 */

declare global {
  interface Window {
    solen?: {
      connect(): Promise<{ account: string }>;
      signAndSubmit(operation: unknown): Promise<{
        accepted: boolean;
        confirmed?: boolean;
        success?: boolean;
        block_height?: number;
        tx_hash?: string;
        error?: string | null;
      }>;
    };
  }
}

export function isSolenInstalled(): boolean {
  return typeof window !== "undefined" && !!window.solen;
}

export async function connectWallet(): Promise<string> {
  if (!window.solen) {
    throw new Error(
      "solenbrowser not detected. Install the Solen wallet extension to continue.",
    );
  }
  const { account } = await window.solen.connect();
  return account; // base58 or hex address
}

export async function signAndSubmit<T>(operation: unknown): Promise<T> {
  if (!window.solen) {
    throw new Error("solenbrowser not detected");
  }
  return (await window.solen.signAndSubmit(operation)) as T;
}

export {};
