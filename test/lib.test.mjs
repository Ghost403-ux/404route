import { test } from "node:test";
import assert from "node:assert/strict";
import { PROFILES, simulateRoute, simulateBatch, privacyScore, leakChecklist,
         buildSocks5Plan, routingReport, sphinxPackets, classifyRpcMethod, validateRpcUrl } from "../lib.mjs";

test("direct profile exposes IP, mixnet profiles hide it", () => {
  assert.equal(simulateRoute({profileId:"direct"}).ipVisibleToRpc, true);
  for (const id of ["balanced","strong","max"])
    assert.equal(simulateRoute({profileId:id}).ipVisibleToRpc, false);
});

test("simulation is deterministic per seed and labelled simulated", () => {
  const a = simulateRoute({profileId:"balanced", seed:7});
  const b = simulateRoute({profileId:"balanced", seed:7});
  assert.deepEqual(a, b);
  assert.equal(a.simulated, true);
});

test("more mixing delay = more latency (batch medians ordered)", () => {
  const d = simulateBatch({profileId:"direct"});
  const bal = simulateBatch({profileId:"balanced"});
  const strong = simulateBatch({profileId:"strong"});
  const max = simulateBatch({profileId:"max"});
  assert.ok(d.p50Ms < bal.p50Ms && bal.p50Ms < strong.p50Ms && strong.p50Ms < max.p50Ms);
  assert.ok(bal.p50Ms < 400, "balanced stays interactive-ish");
});

test("privacy score rises with profile strength, direct is low", () => {
  assert.ok(privacyScore("direct") < privacyScore("dvpn"));
  assert.ok(privacyScore("dvpn") < privacyScore("balanced"));
  assert.ok(privacyScore("balanced") <= privacyScore("max"));
  assert.ok(privacyScore("max") <= 100);
});

test("sphinx packets: fixed-size chunking", () => {
  assert.equal(sphinxPackets(100), 1);
  assert.equal(sphinxPackets(2048), 1);
  assert.equal(sphinxPackets(2049), 2);
  assert.throws(() => sphinxPackets(0));
});

test("leak checklist flags local DNS and direct IP", () => {
  const bad = leakChecklist({profileId:"direct", dnsMode:"local"});
  assert.equal(bad[0].status, "EXPOSED");
  assert.equal(bad[1].status, "EXPOSED");
  const good = leakChecklist({profileId:"balanced", dnsMode:"socks5h"});
  assert.equal(good[0].status, "CLOSED");
  assert.equal(good[1].status, "CLOSED");
  assert.equal(good[2].status, "RESIDUAL"); // exit sees destination — honest residual
});

test("SOCKS5 plan uses socks5h + NetworkRequesterSelector, rejects http RPC", () => {
  const plan = buildSocks5Plan({});
  assert.match(plan.rustSketch, /Socks5MixnetClient::connect_with/);
  assert.match(plan.rustSketch, /socks5h/);
  assert.equal(plan.dryRun, true);
  assert.throws(() => buildSocks5Plan({rpcUrl:"http://example.com"}), /https/);
  assert.equal(validateRpcUrl("not a url").ok, false);
});

test("routing report is labelled simulated with measured blanks", () => {
  const r = routingReport({profileId:"balanced"});
  assert.match(r.markdown, /SIMULATED/);
  assert.match(r.markdown, /measured: ____/);
  assert.match(r.markdown, /IP comparison/);
  assert.ok(r.routed.p50Ms > r.direct.p50Ms);
});

test("rpc method fit: subscriptions poor, signed tx great", () => {
  assert.equal(classifyRpcMethod("eth_subscribe").mixnetFit, "poor");
  assert.equal(classifyRpcMethod("eth_sendRawTransaction").mixnetFit, "great");
  assert.equal(classifyRpcMethod("eth_whatever").kind, "unknown");
});

test("unknown profile throws", () => {
  assert.throws(() => simulateRoute({profileId:"nope"}), /unknown profile/);
  assert.equal(Object.keys(PROFILES).length, 5);
});
