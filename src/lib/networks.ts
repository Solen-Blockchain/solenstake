/**
 * Per-network configuration. Mainnet-only at v1; testnet/devnet entries are
 * sentinel-null so the UI hides stake actions there until a separate test
 * deployment exists.
 */

export interface Network {
  id: "mainnet" | "testnet" | "devnet";
  chainId: number;
  rpcUrl: string;
  explorerUrl: string;
  /** stSOLEN contract address (64-char hex, no `0x`) — null when not deployed. */
  stsolenAddress: string | null;
}

export const MAINNET: Network = {
  id: "mainnet",
  chainId: 1,
  rpcUrl: "https://rpc.solenchain.io",
  explorerUrl: "https://api.solenchain.io",
  stsolenAddress:
    "42c227f9bd58acda8a08f1d274ba61603f08cf8f194fbdd96ad10ceb943c246b",
};

export const TESTNET: Network = {
  id: "testnet",
  chainId: 9000,
  rpcUrl: "https://testnet-rpc.solenchain.io",
  explorerUrl: "https://testnet-api.solenchain.io",
  stsolenAddress: null,
};

export const NETWORKS: Network[] = [MAINNET, TESTNET];

/** v1 default — change once a multi-network UX is needed. */
export const DEFAULT_NETWORK: Network = MAINNET;
