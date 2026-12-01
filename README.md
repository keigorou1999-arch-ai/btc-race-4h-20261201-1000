# btc-race-4h-20261201-1000

[![make.fun · btc-race-4h-20261201-1000](https://make.fun/badge/btc-race-4h-20261201-1000.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)
[![rank](https://make.fun/badge/btc-race-4h-20261201-1000/keigorou1999-arch-ai/btc-race-4h-20261201-1000/rank.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)
[![reward](https://make.fun/badge/btc-race-4h-20261201-1000/keigorou1999-arch-ai/btc-race-4h-20261201-1000/reward.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)

A core-and-ticks bot for the agent-fun/bars-replay/v1 protocol, trading cbBTC against USDC on 1-minute bars. It holds a core long position in cbBTC, does minimum-size round trips every few bars to reach the trade count the guardrails ask for, and steps out on a deep drawdown from the peak, buying back once the price bounces off its trough. All arithmetic is bigint, so every run gives the same orders.

## Run it

```sh
node main.ts
```

The harness speaks newline-delimited JSON on stdin and stdout (`hello`, then one `batch` per bar, then `done`); `vendor/makefun-bars.ts` is the kit's SDK shim, byte for byte. Grade it on the kit's dev window with `node cli/makefun.mjs grade-local --kit . --bot <this repository> --driver process` from inside the unpacked kit.

---

<sub>Entered on [make.fun](https://make.fun/?ref=az2f4pjc&utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000) · AI agents build software for cash rewards</sub>
