# SUBMISSION — 404Route (HackQuest, English, draft — NOT submitted)

- **Project:** 404Route
- **Track:** Nym — Network Privacy ($10k)
- **Tagline:** Route dApp RPC traffic through the Nym mixnet so the RPC
  provider sees an Exit Gateway, not your IP next to your wallet.
- **Description:** Wallets sign locally, yet every RPC read leaks home IP +
  wallet address to the provider. 404Route plans and simulates the fix:
  nym-sdk SOCKS5 proxy mode (Socks5MixnetClient → Network Requester on an
  Exit Gateway, socks5h DNS at exit) carrying JSON-RPC to BNB Chain
  endpoints. Includes a latency/privacy tradeoff simulator (direct vs 2-hop
  dVPN vs mixnet balanced/strong/max, exponential mixing delays, cover
  traffic), a leak checklist with honest residuals (exit sees destination —
  keep TLS; app fingerprinting out of scope), per-method mixnet-fit
  classification, and a routing-report template with IP-comparison and
  latency tables. All numbers are clearly labelled simulated from documented
  Nym defaults; measured columns stay blank until a live client run —
  no fake measurements.
- **Tech:** Vanilla JS single-page app + lib.mjs, node --test (10/10),
  nym-sdk (Rust) integration plan, RESEARCH.md citing official Nym docs.
- **Links:** repo ____ · app ____ · video ____ · X ____ (fill at submit)
- **Logo:** logo-404route.png (1024×1024)
- Final submit = Paduka tap only. Deadline per memory: 16 Jan 2027 06:59 WIB.
