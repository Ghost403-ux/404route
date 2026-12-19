# RESEARCH — Nym track facts (verified 2026-12-20 via official docs)

## How the mixnet routes (proxy mode, our path)
- 5 hops: Entry Gateway → 3 layers of Mix Nodes → Exit Gateway → internet.
  Each Mix Node strips one Sphinx layer, holds the packet for a random
  (exponential) delay, reorders, forwards; cover traffic runs constantly.
  https://nym.com/docs/network/mixnet-mode
- Client defaults: ~15 ms average mixing delay per hop, a packet roughly
  every 20 ms, background cover roughly every 200 ms; Mixnet Tuning range
  0–200 ms per hop, continuous traffic ~0.7–2 Mbps.
  https://nym.com/blog/mixnet-tuning
- Sphinx packets are fixed-size, so length reveals nothing (same source).
  Payload capacity 2048 B in lib.mjs is a modelling approximation — simulated.

## SDK integration we plan for (not run live)
- `nym-sdk` is the Rust SDK; modules share a `MixnetClient` (gateway
  connections, Sphinx encryption, cover traffic). SOCKS5 module = Stable.
  https://nym.com/docs/developers/rust
- SOCKS5 module: `Socks5MixnetClient` = local SOCKS5 proxy; traffic exits at
  a **Network Requester** on an Exit Gateway which makes the real request.
  Proxy-mode, not end-to-end. `socks5_url()` returns `socks5h://` (DNS at
  exit). Auto-discovery: `connect_with(NetworkRequesterSelector::any(), …)`
  queries mainnet directory, weighted by performance.
  https://nym.com/docs/developers/rust/socks5
- Install: crates.io / git, MSRV Rust 1.87+, `socks5` feature on by default.
  https://nym.com/docs/developers/rust/importing
- Exit services: Network Requester (application-layer SOCKS proxy, used by
  SDK SOCKS5 module) vs IP Packet Router (raw IP tunnel; NymVPN/smolmix).
  Exit Gateway sees destinations, not senders. Exit policy = deny list.
  https://nym.com/docs/network/infrastructure/exit-services
- Standalone alternative: `nym-socks5-client` + `nym-node` Exit Gateway
  (network-requester migrated into nym-node).
  https://nym.com/docs/developers/clients/socks5

## Honest gate
- Live run needs a real mixnet client: gateway connection, keys/credentials,
  a reachable Network Requester. This entry is a **dry-run simulator +
  routing-report template**; all latency/privacy numbers are simulated from
  the documented defaults above. No measurement is claimed anywhere.
- Residual leaks stated in-app: exit sees destination (keep TLS), app-level
  fingerprinting and address reuse are out of mixnet scope, realtime
  subscriptions fit poorly (poll instead).
- Docs note mixing latency suits messaging/API calls, not realtime
  (mixnet-mode page) — RPC reads/signed-tx submission are API-shaped. ✓
