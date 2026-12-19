# 404Route — dApp RPC through the Nym mixnet

**BNB Privacy Hackathon · Nym track (Network Privacy)**

Your wallet signs locally — but your RPC provider still logs your home IP
next to your wallet address on every `eth_getBalance`. 404Route breaks that
IP↔wallet link: dApp/wallet RPC traffic goes through the Nym mixnet in
SOCKS5 proxy mode (`nym-sdk` `Socks5MixnetClient` → Network Requester on an
Exit Gateway), so the provider sees an Exit Gateway IP only.

## What's here
- `index.html` + `lib.mjs` — latency/privacy tradeoff simulator
  (direct vs 2-hop dVPN vs mixnet balanced/strong/max), leak checklist,
  SOCKS5 integration plan, routing-report generator.
- `test/lib.test.mjs` — 10 tests, `node --test`.
- `RESEARCH.md` — verified Nym facts with official doc links.
- `SUBMISSION.md`, `VIDEO-AND-SUBMISSION.md`, `video/404route-pitch.mp4`.

## Honest status: dry-run simulator
No live mixnet client is started and **no number here is measured** — every
latency/privacy figure is simulated from documented Nym defaults (~15 ms
mean mixing delay/hop, ~20 ms send interval, cover traffic, 0–200 ms tuning
range). The routing report ships with blank "measured" columns and a
live-run checklist (exit IP check, direct-IP comparison, live p50/p90) to
fill in after connecting a real client — that needs gateway access +
keys/credentials, which is the stated gate, not faked around.

## Run
```bash
node --test
python3 -m http.server 8000   # then open http://localhost:8000
```

Distinct from sibling entries: 404Swap (NEAR payroll), 404Agent (Hinkal
agent payments), 404Till (Privacy Pools checkout) — 404Route is network-layer
privacy for RPC traffic, not payment privacy.
