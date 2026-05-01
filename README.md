# solenstake

Standalone dapp for stSOLEN — Solen's liquid-staking derivative.

Deposit SOLEN, receive stSOLEN, earn validator rewards while staying liquid.
Withdrawals run through a queue with the staking module's 7-epoch unbonding.

## Stack

- Vite + React 19 + TypeScript
- Tailwind for styling
- `window.solen` (from solenbrowser) for signing — no key handling here

## Quickstart

```bash
cd ~/solenstake
npm install
npm run dev      # dev server on :5173
npm run build    # production bundle
npm run typecheck
```

## Network

Mainnet only at v1. The contract address is hardcoded in
`src/lib/networks.ts`:

```
mainnet: bee37513c713e55113115dda2ae41d1ddd67802d99610708ec289130c1c8edc5
```

Testnet/devnet entries are sentinel-null and the UI hides stake actions
when `stsolenAddress` is null. Update `networks.ts` when a test deployment
exists.

## Status

| Surface | Status |
|---|---|
| Stake tab | **Working** (read rate, preview mint, submit deposit op) |
| Unstake tab | Stub — coming next |
| Claims tab | Stub — coming next |
| Admin page | Not started |
| APY display | Not started |

The Stake tab is fully functional against the deployed mainnet contract,
provided the user has solenbrowser installed.

## Architecture notes

- `src/lib/rate.ts` — BigInt-only exchange-rate math, mirrors the contract's
  u128 arithmetic exactly. Never coerce u128 values to `Number`.
- `src/lib/stsolen.ts` — RPC + view + op-builder helpers. UserOp shapes
  match `window.solen.signAndSubmit`'s expected format.
- `src/lib/wallet.ts` — thin `window.solen` wrapper. We never see the
  user's seed; signing happens in the extension.
- `src/lib/networks.ts` — per-network config; mainnet-only at v1.

See `~/solendocs/docs/guides/stsolen-ui-integration.md` for the full design
plan covering the missing surfaces.
