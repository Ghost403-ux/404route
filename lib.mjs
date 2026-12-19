// 404Route — route dApp RPC traffic through the Nym mixnet so the RPC
// provider sees an Exit Gateway, not your IP next to your wallet.
// DRY-RUN SIMULATOR: every latency/privacy number here is SIMULATED from
// documented Nym parameters (see RESEARCH.md). No live mixnet client is
// started and no measurement is claimed.

export const PROFILES = {
  direct:   { id:"direct",   label:"Direct RPC (no privacy)", hops:0, mixLayers:0, meanDelayMsPerLayer:0,   coverPps:0,  sendIntervalMs:0,  dns:"local",  exitSeesDestination:false, ipVisibleToRpc:true },
  dvpn:     { id:"dvpn",     label:"2-hop dVPN (fast mode)",  hops:2, mixLayers:0, meanDelayMsPerLayer:0,   coverPps:0,  sendIntervalMs:0,  dns:"remote", exitSeesDestination:true,  ipVisibleToRpc:false },
  balanced: { id:"balanced", label:"Mixnet balanced (Nym default 15ms/hop)", hops:5, mixLayers:3, meanDelayMsPerLayer:15,  coverPps:5,  sendIntervalMs:20, dns:"socks5h", exitSeesDestination:true, ipVisibleToRpc:false },
  strong:   { id:"strong",   label:"Mixnet strong (100ms/hop)",              hops:5, mixLayers:3, meanDelayMsPerLayer:100, coverPps:5,  sendIntervalMs:20, dns:"socks5h", exitSeesDestination:true, ipVisibleToRpc:false },
  max:      { id:"max",      label:"Mixnet max (200ms/hop, tuning ceiling)", hops:5, mixLayers:3, meanDelayMsPerLayer:200, coverPps:10, sendIntervalMs:10, dns:"socks5h", exitSeesDestination:true, ipVisibleToRpc:false },
};

// Documented defaults (RESEARCH.md): ~15ms mean mixing delay per hop,
// a packet roughly every 20ms, background cover roughly every 200ms,
// fixed-size Sphinx packets. Payload capacity below is a modelling
// approximation, labelled simulated wherever it surfaces.
export const SPHINX_PAYLOAD_BYTES = 2048;

export const RPC_METHODS = {
  eth_call:               { kind:"read",  latencyClass:"interactive", mixnetFit:"good",  note:"Balance/quote reads tolerate a few hundred ms." },
  eth_getBalance:         { kind:"read",  latencyClass:"interactive", mixnetFit:"good",  note:"The classic IP↔wallet leak: provider logs IP + address together." },
  eth_getLogs:            { kind:"read",  latencyClass:"batch",       mixnetFit:"great", note:"History scans are delay-tolerant and highly identifying." },
  eth_sendRawTransaction: { kind:"write", latencyClass:"batch",       mixnetFit:"great", note:"Already signed locally; submission timing is the only leak left." },
  eth_subscribe:          { kind:"stream",latencyClass:"realtime",    mixnetFit:"poor",  note:"Long-lived subscription: use polling via mixnet instead." },
};

export function classifyRpcMethod(method){
  return RPC_METHODS[method] ?? { kind:"unknown", latencyClass:"interactive", mixnetFit:"ok", note:"Unclassified method; assume interactive read." };
}

// Deterministic seeded RNG so simulator runs are reproducible in tests/demo.
export function mulberry32(seed){
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Exponential mixing delay, as in Loopix/Nym: memoryless, destroys timing order.
export function exponentialDelay(meanMs, rng){
  if (meanMs <= 0) return 0;
  return -meanMs * Math.log(1 - rng());
}

export function sphinxPackets(payloadBytes){
  if (!Number.isFinite(payloadBytes) || payloadBytes <= 0) throw new Error("payloadBytes must be > 0");
  return Math.max(1, Math.ceil(payloadBytes / SPHINX_PAYLOAD_BYTES));
}

/**
 * Simulate ONE RPC round trip. All outputs are simulated.
 * baseRttMs = assumed clearnet round-trip to the RPC provider (user input).
 */
export function simulateRoute({ profileId="balanced", method="eth_getBalance", payloadBytes=512, baseRttMs=80, seed=404 } = {}){
  const p = PROFILES[profileId];
  if (!p) throw new Error(`unknown profile: ${profileId}`);
  if (!(baseRttMs >= 0)) throw new Error("baseRttMs must be >= 0");
  const rng = mulberry32(seed);
  const packets = sphinxPackets(payloadBytes);
  // Each direction crosses the 3 mix layers; request + response both mix.
  const layerDelays = [];
  for (let d = 0; d < 2; d++)
    for (let l = 0; l < p.mixLayers; l++)
      layerDelays.push(exponentialDelay(p.meanDelayMsPerLayer, rng));
  const mixingMs = layerDelays.reduce((a,b)=>a+b,0);
  // Poisson sending: real packets slot into a steady stream (~20ms apart).
  const queueMs = p.sendIntervalMs ? rng() * p.sendIntervalMs * packets : 0;
  const hopOverheadMs = p.hops * 8; // modelling assumption, simulated
  const totalMs = baseRttMs + mixingMs + queueMs + hopOverheadMs;
  return {
    simulated: true,
    profile: p.id, method, fit: classifyRpcMethod(method),
    packets, layerDelaysMs: layerDelays.map(x=>+x.toFixed(1)),
    baseRttMs, mixingMs:+mixingMs.toFixed(1), queueMs:+queueMs.toFixed(1),
    hopOverheadMs, totalMs:+totalMs.toFixed(1),
    addedMs:+(totalMs-baseRttMs).toFixed(1),
    ipVisibleToRpc: p.ipVisibleToRpc,
    rpcSees: p.ipVisibleToRpc ? "your home IP + wallet address" : "Exit Gateway / Network Requester IP only",
    dnsLeak: p.dns === "local",
  };
}

export function simulateBatch(opts={}, runs=200){
  if (!(runs>=1 && runs<=10000)) throw new Error("runs must be 1..10000");
  const totals = [];
  for (let i=0;i<runs;i++) totals.push(simulateRoute({...opts, seed:(opts.seed??404)+i}).totalMs);
  totals.sort((a,b)=>a-b);
  const q = f => +totals[Math.min(runs-1, Math.floor(f*runs))].toFixed(1);
  return { simulated:true, runs, p50Ms:q(.5), p90Ms:q(.9), p99Ms:q(.99),
           meanMs:+(totals.reduce((a,b)=>a+b,0)/runs).toFixed(1) };
}

// Heuristic 0..100 — a teaching score, NOT a measured anonymity guarantee.
export function privacyScore(profileId){
  const p = PROFILES[profileId];
  if (!p) throw new Error(`unknown profile: ${profileId}`);
  let s = 0;
  if (!p.ipVisibleToRpc) s += 35;                 // IP↔wallet link broken at RPC
  s += p.mixLayers * 10;                          // reordering per layer
  s += Math.min(15, p.meanDelayMsPerLayer / 200 * 15);
  if (p.coverPps > 0) s += 10;                    // unobservability
  if (p.dns === "socks5h") s += 10;               // no local DNS leak
  return Math.min(100, Math.round(s));
}

export function leakChecklist({ profileId="balanced", dnsMode="socks5h", walletFingerprint=false, timingSensitive=false } = {}){
  const p = PROFILES[profileId];
  if (!p) throw new Error(`unknown profile: ${profileId}`);
  const out = [];
  out.push({ leak:"RPC provider logs IP + wallet address together", status: p.ipVisibleToRpc ? "EXPOSED" : "CLOSED",
             fix: p.ipVisibleToRpc ? "Route via mixnet SOCKS5 (proxy mode)" : "RPC sees Exit Gateway IP only" });
  out.push({ leak:"Local DNS query reveals RPC hostname", status: dnsMode==="socks5h" ? "CLOSED" : "EXPOSED",
             fix:"Use socks5h:// so the Network Requester resolves DNS" });
  out.push({ leak:"Exit Gateway sees destination + payload", status: p.exitSeesDestination ? "RESIDUAL" : "N/A",
             fix:"Keep TLS to the RPC endpoint; exit sees destination, not sender" });
  out.push({ leak:"Timing correlation by a global observer", status: p.mixLayers ? "MITIGATED" : "EXPOSED",
             fix: p.mixLayers ? "Exponential delays + cover traffic reorder packets" : "No mixing in this profile" });
  out.push({ leak:"Wallet/dApp fingerprint (headers, address reuse)", status: walletFingerprint ? "EXPOSED" : "MITIGATED",
             fix:"Mixnet hides network metadata, not application fingerprints" });
  out.push({ leak:"Realtime subscription timing pattern", status: timingSensitive ? "RESIDUAL" : "MITIGATED",
             fix:"Prefer polling reads over eth_subscribe through the mixnet" });
  return out;
}

export function validateRpcUrl(rpcUrl){
  let u; try { u = new URL(rpcUrl); } catch { return { ok:false, error:"not a valid URL" }; }
  if (u.protocol !== "https:") return { ok:false, error:"RPC URL must be https: (TLS protects payload from the Exit Gateway)" };
  return { ok:true, host:u.host };
}

// The real integration this simulator plans for: nym-sdk SOCKS5 module.
export function buildSocks5Plan({ rpcUrl="https://bsc-dataseed.bnbchain.org", listener="127.0.0.1:1080", selector="any" } = {}){
  const v = validateRpcUrl(rpcUrl);
  if (!v.ok) throw new Error(v.error);
  if (!["any","exact","in_countries"].includes(selector)) throw new Error(`unknown selector: ${selector}`);
  return {
    dryRun: true,
    steps: [
      "Add nym-sdk (Rust, MSRV 1.87+) with default features — `socks5` is on by default",
      `Socks5MixnetClient::connect_with(NetworkRequesterSelector::${selector}(), Some("${listener}")) — auto-discovers a Network Requester on an Exit Gateway`,
      "Point the wallet/dApp HTTP client at client.socks5_url() — it returns socks5h:// so DNS resolves at the exit, never locally",
      `Send JSON-RPC to ${rpcUrl} through that proxy; the provider sees the Exit Gateway IP, not yours`,
      "Keep signing local: only signed payloads / read calls cross the mixnet",
    ],
    rustSketch: [
      "use nym_sdk::mixnet::{NetworkRequesterSelector, Socks5MixnetClient};",
      `let client = Socks5MixnetClient::connect_with(NetworkRequesterSelector::${selector}(), None).await?;`,
      "let proxy = reqwest::Proxy::all(client.socks5_url())?; // socks5h://127.0.0.1:1080",
      `// POST JSON-RPC to ${rpcUrl} via this client — IP↔wallet link broken`,
    ].join("\n"),
    gate: "LIVE GATE: running this needs a real mixnet client (gateway connection + keys/credentials). This demo never starts one; numbers are simulated.",
  };
}

export function routingReport({ profileId="balanced", method="eth_getBalance", baseRttMs=80, runs=200 } = {}){
  const p = PROFILES[profileId];
  if (!p) throw new Error(`unknown profile: ${profileId}`);
  const direct = simulateBatch({ profileId:"direct", method, baseRttMs }, runs);
  const routed = simulateBatch({ profileId, method, baseRttMs }, runs);
  const leaks = leakChecklist({ profileId });
  const md = [
    `# 404Route routing report — ${p.label}`,
    ``,
    `> ⚠️ SIMULATED numbers (model from documented Nym defaults, RESEARCH.md).`,
    `> Replace the "measured" column after a live run with a real mixnet client.`,
    ``,
    `## IP comparison`,
    `| Path | IP seen by RPC provider | IP↔wallet link |`,
    `|---|---|---|`,
    `| Direct | your home IP (measured: ____) | intact |`,
    `| 404Route (${p.id}) | Exit Gateway / Network Requester IP (measured: ____) | broken |`,
    ``,
    `## Latency — ${method}, ${runs} simulated runs, base RTT ${baseRttMs}ms`,
    `| Path | p50 | p90 | p99 | mean |`,
    `|---|---|---|---|---|`,
    `| Direct (simulated) | ${direct.p50Ms}ms | ${direct.p90Ms}ms | ${direct.p99Ms}ms | ${direct.meanMs}ms |`,
    `| ${p.id} (simulated) | ${routed.p50Ms}ms | ${routed.p90Ms}ms | ${routed.p99Ms}ms | ${routed.meanMs}ms |`,
    `| Measured live | ____ | ____ | ____ | ____ |`,
    ``,
    `Privacy score (heuristic, simulated): ${privacyScore(profileId)}/100`,
    ``,
    `## Leak checklist`,
    ...leaks.map(l=>`- [${l.status}] ${l.leak} — ${l.fix}`),
    ``,
    `## Live-run checklist (fill in, do not fake)`,
    `- [ ] nym-sdk client connected, gateway: ____`,
    `- [ ] Network Requester selector / exit country: ____`,
    `- [ ] curl --socks5-hostname 127.0.0.1:1080 https://api.ipify.org → ____`,
    `- [ ] Direct IP for comparison → ____`,
    `- [ ] ${method} latency over 50 live calls: p50 ____ p90 ____`,
  ].join("\n");
  return { simulated:true, profile:profileId, direct, routed, markdown:md };
}
