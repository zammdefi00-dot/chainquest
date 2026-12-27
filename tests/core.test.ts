import assert from "node:assert/strict";
import { test } from "node:test";
import { claim, lockFor, metres, normalize, opens, qrSecret, verifyClaim } from "../src/chain/proof.ts";
import { judge, levelOf, tally, xpForLevel } from "../src/chain/score.ts";
import type { Proof, Quest } from "../src/chain/types.ts";

const ALICE = "Ali1111111111111111111111111111111111111111";
const BOB = "Bob2222222222222222222222222222222222222222";
const MAKER = "Mak3333333333333333333333333333333333333333";

test("answers match however they are typed", () => {
  assert.equal(normalize("  The Lighthouse! "), "lighthouse");
  assert.equal(normalize("Café  au-lait"), "cafe au lait");
  assert.ok(opens(lockFor("q1", 0, "Lighthouse"), "q1", 0, "the lighthouse"));
  assert.ok(!opens(lockFor("q1", 0, "Lighthouse"), "q1", 0, "harbour"));
  // Same answer, different quest or step: different lock.
  assert.notEqual(lockFor("q1", 0, "x"), lockFor("q2", 0, "x"));
  assert.notEqual(lockFor("q1", 0, "x"), lockFor("q1", 1, "x"));
});

test("a claim proves the answer for one wallet only", () => {
  const lock = lockFor("q1", 2, "seven bridges");
  const sig = claim("q1", 2, "Seven Bridges", ALICE);
  assert.ok(verifyClaim(lock, "q1", 2, ALICE, sig));
  assert.ok(!verifyClaim(lock, "q1", 2, BOB, sig), "copied claim must fail for another wallet");
  assert.ok(!verifyClaim(lock, "q1", 1, ALICE, sig));
  assert.ok(!verifyClaim(lock, "q1", 2, ALICE, claim("q1", 2, "wrong", ALICE)));
  assert.ok(!verifyClaim(lock, "q1", 2, ALICE, "zz"));
});

test("qr secrets look right", () => {
  assert.match(qrSecret(), /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
});

test("distance", () => {
  const d = metres({ lat: 51.5007, lng: -0.1246 }, { lat: 51.5014, lng: -0.1419 });
  assert.ok(d > 1150 && d < 1250, String(d));
});

test("levels", () => {
  assert.equal(xpForLevel(1), 0);
  assert.equal(xpForLevel(2), 100);
  assert.equal(levelOf(0).level, 1);
  assert.equal(levelOf(99).level, 1);
  assert.equal(levelOf(100).level, 2);
  assert.equal(levelOf(1120).level, 5);
});

const quest = (over: Partial<Quest> = {}): Quest => ({
  id: "q1",
  creator: MAKER,
  title: "Test",
  blurb: "",
  mode: "online",
  place: "",
  lat: null,
  lng: null,
  rarity: "rare",
  xp: 300,
  host: "Gecko Guild",
  arena: true,
  starts: 0,
  ends: 0,
  steps: [
    { title: "Riddle", kind: "answer", lock: lockFor("q1", 0, "moon") },
    { title: "QR", kind: "qr", lock: lockFor("q1", 1, "AAAA-BBBB-CCCC") },
    { title: "Photo", kind: "photo", clue: "Show the statue" },
  ],
  created: 0,
  tx: "t0",
  ...over,
});

let n = 0;
const proof = (p: Partial<Proof>): Proof => ({ id: `p${++n}`, quest: "q1", step: 0, player: ALICE, kind: "answer", at: ++n * 1000, tx: `tx${n}`, ...p });

test("tally: steps, finishing, photos waiting for review, teams", () => {
  const q = quest();
  const proofs = [
    proof({ step: 0, kind: "answer", sig: claim("q1", 0, "moon", ALICE) }),
    proof({ step: 0, kind: "answer", sig: claim("q1", 0, "moon", ALICE) }), // duplicate, no double XP
    proof({ step: 1, kind: "qr", sig: claim("q1", 1, "aaaa bbbb cccc", ALICE) }),
    proof({ id: "photoA", step: 2, kind: "photo", media: "m1", payer: ALICE }),
    proof({ step: 0, kind: "answer", player: BOB, sig: claim("q1", 0, "moon", ALICE) }), // stolen claim
    proof({ id: "photoB", step: 2, kind: "photo", media: "m2", player: BOB, payer: BOB }),
  ];
  const before = tally([q], proofs, []);
  assert.equal(before.players.get(ALICE)!.xp, 200);
  assert.equal(before.players.get(BOB), undefined);
  assert.equal(before.pending.length, 2);

  const reviews = [
    { id: "r1", quest: "q1", proof: "photoA", ok: true, at: 1e9, payer: MAKER },
    { id: "r2", quest: "q1", proof: "photoB", ok: true, at: 1e9, payer: BOB }, // not the creator: ignored
  ];
  const after = tally([q], proofs, reviews, (w) => (w === ALICE ? "Night Owls" : ""));
  const a = after.players.get(ALICE)!;
  assert.equal(a.xp, 300 + 75);
  assert.deepEqual(a.finished, ["q1"]);
  assert.ok(a.achievements.includes("questbound"));
  assert.ok(a.achievements.includes("first-blood"));
  assert.equal(after.teams.get("Night Owls"), 375);
  assert.equal(after.pending.length, 1);
  assert.ok(after.players.get(MAKER)!.achievements.includes("maker"));
});

test("judge: time window and place radius", () => {
  const q = quest({
    ends: 5000,
    steps: [{ title: "Go", kind: "place", at: { lat: 6.5, lng: 3.4, r: 40 } }],
  });
  const ok = proof({ step: 0, kind: "place", lat: 6.5002, lng: 3.4, at: 4000, payer: ALICE });
  assert.equal(judge(q, ok, new Map()), "ok");
  assert.equal(judge(q, { ...ok, at: 6000 }, new Map()), "bad");
  assert.equal(judge(q, { ...ok, lat: 6.52 }, new Map()), "bad");
  assert.equal(judge(q, { ...ok, payer: BOB }, new Map()), "bad");
});
