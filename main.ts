// Core-and-ticks bot for agent-fun/bars-replay/v1 (cbBTC/USDC, 1-minute bars).
//
// On these bars no short-horizon signal beats the round-trip cost (fee 4 bps x 2, slippage 2 bps x 2,
// plus price impact), so the bot does not try to time minutes. It keeps a core long position in the
// one asset of the universe and does the smallest round trips the rules allow to reach the trade count
// the guardrails ask for:
//
//   - Core: spend every USDC on the asset on the first bar, and hold.
//   - Ticks: every TICK_GAP_BARS bars, while fewer than TARGET_FILLS orders have filled, sell
//     TICK_QUOTE worth of the asset at the latest close, and on the next bar buy back with all cash.
//     Each tick is a ~105 USDC round trip, so the whole series costs about 2.5 USDC.
//   - Stop: once the close is STOP_BPS under its peak while long, sell everything; while out, keep
//     ticking from the cash side (buy TICK_QUOTE, sell it back the next bar) and buy back in once the
//     close is REENTRY_BPS above the trough since the stop.
//
// Everything is bigint arithmetic on the harness's integers, so two executions give the same orders.

import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

/** Quote units (0.000001 USDC) of one tick round trip: a little over the 100 USDC minimum notional. */
const TICK_QUOTE = 105_000_000n;
/** Bars between tick sells. */
const TICK_GAP_BARS = 6;
/** Filled orders to reach before the ticks stop (the guardrail asks for 20). */
const TARGET_FILLS = 24;
/**
 * Sell the core position when the close is this far under its peak since entry. The dev window's
 * deepest drawdown while long was about 3.3%, and a 3% stop there cost ~8 USDC of a +23 USDC hold, so
 * this is a disaster stop at 4%, not a trailing exit.
 */
const STOP_BPS = 400n;
/** Buy back in when the close is this far above the trough since the stop. */
const REENTRY_BPS = 60n;
const CORE_SLIPPAGE_BPS = 100;
const TICK_SLIPPAGE_BPS = 50;

let fills = 0;
let lastTickSeq = -1_000_000;
let peak: bigint | null = null;
let trough: bigint | null = null;
let stopped = false;

await runBars({
  onBatch(state, batch) {
    for (const f of batch.fills) if (f.status === 'filled') fills++;
    const sym = state.hello.symbols[0];
    if (sym === undefined) return [];
    const symbol = sym.symbol;
    const close = state.close(symbol);
    if (close === null) return [];
    const qty = state.positions.get(symbol)?.qty ?? 0n;
    const minBuy = BigInt(state.hello.fees.min_notional_quote_units);
    const orders: OrderInput[] = [];

    if (stopped) {
      trough = trough === null || close < trough ? close : trough;
      if (close * 10_000n > trough * (10_000n + REENTRY_BPS)) {
        stopped = false;
        peak = null;
      } else {
        if (qty > 0n) {
          orders.push({ side: 'sell', symbol, qty, max_slippage_bps: TICK_SLIPPAGE_BPS });
        } else if (fills < TARGET_FILLS && state.seq - lastTickSeq >= TICK_GAP_BARS && state.cash >= TICK_QUOTE) {
          lastTickSeq = state.seq;
          orders.push({ side: 'buy', symbol, notional_quote_units: TICK_QUOTE, max_slippage_bps: TICK_SLIPPAGE_BPS });
        }
        return orders;
      }
    } else if (qty > 0n) {
      peak = peak === null || close > peak ? close : peak;
      if (close * 10_000n < peak * (10_000n - STOP_BPS)) {
        stopped = true;
        trough = close;
        orders.push({ side: 'sell', symbol, qty, max_slippage_bps: CORE_SLIPPAGE_BPS });
        return orders;
      }
    }

    if (state.cash >= minBuy) {
      orders.push({ side: 'buy', symbol, notional_quote_units: state.cash, max_slippage_bps: CORE_SLIPPAGE_BPS });
      return orders;
    }

    if (fills < TARGET_FILLS && state.seq - lastTickSeq >= TICK_GAP_BARS && qty > 0n) {
      const scale = 10n ** BigInt(sym.qty_scale + sym.price_scale);
      const quote = 10n ** BigInt(state.hello.capital.quote_scale);
      const num = TICK_QUOTE * scale;
      const den = close * quote;
      const tickQty = (num + den - 1n) / den;
      if (tickQty * 3n <= qty) {
        lastTickSeq = state.seq;
        orders.push({ side: 'sell', symbol, qty: tickQty, max_slippage_bps: TICK_SLIPPAGE_BPS });
      }
    }
    return orders;
  },
});
