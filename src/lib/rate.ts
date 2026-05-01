/**
 * Exchange-rate math, BigInt throughout. Mirrors the contract's u128
 * arithmetic so off-chain previews match what the contract will mint/owe.
 *
 *   mint  = solen_in   * total_supply / total_pooled_solen   [normal]
 *   owed  = stsolen_in * total_pooled_solen / total_supply
 *   mint  = solen_in - 1000                                  [first deposit]
 *
 * Never coerce to Number — Solen's u128 is well past Number.MAX_SAFE_INTEGER
 * for any realistic pool size.
 */

export const SOLEN_DECIMALS = 8n;
export const SOLEN_BASE_UNIT = 100_000_000n; // 10^8
export const BOOTSTRAP_BURN = 1_000n;
export const MIN_FIRST_DEPOSIT = 11_100n;

export interface ExchangeRate {
  pool: bigint; // total_pooled_solen, base units
  supply: bigint; // total_supply, base units
}

/** stSOLEN minted for a given SOLEN deposit at `rate`. */
export function previewMint(amountIn: bigint, rate: ExchangeRate): bigint {
  if (amountIn <= 0n) return 0n;
  // First-ever deposit: bootstrap-burn carve-out.
  if (rate.supply === 0n) {
    if (amountIn < MIN_FIRST_DEPOSIT) return 0n;
    return amountIn - BOOTSTRAP_BURN;
  }
  if (rate.pool === 0n) return 0n; // invariant violation — protect against div-by-zero
  return (amountIn * rate.supply) / rate.pool;
}

/** SOLEN owed for a given stSOLEN burn at `rate`. */
export function previewOwed(stsolenIn: bigint, rate: ExchangeRate): bigint {
  if (stsolenIn <= 0n || rate.supply === 0n) return 0n;
  return (stsolenIn * rate.pool) / rate.supply;
}

/** SOLEN-equivalent backing of an stSOLEN balance at `rate`. */
export function backingValue(stsolenBal: bigint, rate: ExchangeRate): bigint {
  return previewOwed(stsolenBal, rate);
}

/** Format a base-unit amount as a human-readable SOLEN/stSOLEN string. */
export function formatBaseUnits(
  amount: bigint,
  decimals: bigint = SOLEN_DECIMALS,
): string {
  const divisor = 10n ** decimals;
  const whole = amount / divisor;
  const frac = amount % divisor;
  if (frac === 0n) return whole.toString();
  const padded = frac.toString().padStart(Number(decimals), "0");
  // Trim trailing zeros for a tighter display.
  const trimmed = padded.replace(/0+$/, "");
  return trimmed.length === 0 ? whole.toString() : `${whole}.${trimmed}`;
}

/** Parse a user-typed SOLEN string into base units. Throws on malformed input. */
export function parseBaseUnits(
  input: string,
  decimals: bigint = SOLEN_DECIMALS,
): bigint {
  const trimmed = input.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error(`invalid number: "${input}"`);
  }
  const [whole, frac = ""] = trimmed.split(".");
  if (BigInt(frac.length) > decimals) {
    throw new Error(
      `too many fractional digits (max ${decimals}): "${input}"`,
    );
  }
  const padded = (frac + "0".repeat(Number(decimals))).slice(
    0,
    Number(decimals),
  );
  return BigInt(whole!) * 10n ** decimals + BigInt(padded || "0");
}
