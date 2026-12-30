import assert from "node:assert/strict";
import { test } from "node:test";
import { DAILY_AUTHORITY, DAY, dailyByDay, dailyKey, fastest, streakOf, topStreaks } from "../src/chain/daily.ts";
import { dailyKey as apiKey } from "../api/daily.ts";
import { claim, lockFor } from "../src/chain/proof.ts";
import { tally } from "../src/chain/score.ts";
import type { Proof, Quest } from "../src/chain/types.ts";

const ALICE = "Ali1111111111111111111111111111111111111111";
const BOB = "Bob2222222222222222222222222222222222222222";
const D0 = 20_000; // a day number

const daily = (i: number, creator = DAILY_AUTHORITY): Quest => ({
  id: `d${i}`, creator, title: `Daily ${i}`, blurb: "", mode: "online", place: "", lat: null, lng: null, rarity: "uncommon", xp: 150,
  host: "ChainQuest Daily", arena: false, starts: (D0 + i) * DAY, ends: (D0 + i + 1) * DAY,
  steps: [{ title: "Today's riddle", kind: "answer", lock: lockFor(`d${i}`, 0, `a${i}`) }], created: i, tx: `t${i}`,
});
let n = 0;
const solve = (i: number, who: string, after = 60_000): Proof => ({
  id: `p${++n}`, quest: `d${i}`, step: 0, player: who, kind: "answer", sig: claim(`d${i}`, 0, `a${i}`, who), at: (D0 + i) * DAY + after, tx: `x${n}`,
});

test("day keys differ by day and seed", () => {
  assert.notEqual(dailyKey("s", 1), dailyKey("s", 2));
  assert.notEqual(dailyKey("s", 1), dailyKey("t", 1));
  assert.equal(dailyKey("s", 1), dailyKey("s", 1));
  assert.equal(apiKey("seed", 20817), dailyKey("seed", 20817), "the API and the site must derive the same key");
});

test("only the daily wallet makes daily riddles", () => {
  const m = dailyByDay([daily(0), daily(1, BOB)]);
  assert.equal(m.size, 1);
  assert.equal(m.get(D0)?.id, "d0");
});

test("streaks: count days in a row, survive an unsolved today, break on a missed day", () => {
  const qs = [0, 1, 2, 3, 4].map((i) => daily(i));
  const proofs = [solve(0, ALICE), solve(1, ALICE), solve(2, ALICE), solve(3, ALICE), solve(0, BOB), solve(2, BOB), solve(3, BOB)];
  const ledger = tally(qs, proofs, []);
  const m = dailyByDay(qs);
  const day4 = (D0 + 4) * DAY + 1000;
  assert.deepEqual(streakOf(ALICE, m, ledger, day4), { current: 4, best: 4, today: false }, "today unsolved keeps the streak");
  assert.deepEqual(streakOf(BOB, m, ledger, day4), { current: 2, best: 2, today: false });
  const day5 = (D0 + 5) * DAY + 1000;
  assert.equal(streakOf(ALICE, m, ledger, day5).current, 0, "missing a whole day breaks it");
  assert.equal(streakOf(ALICE, m, ledger, day5).best, 4);
  assert.deepEqual(topStreaks(m, ledger, day4).map((s) => s.wallet), [ALICE, BOB]);
});

test("a late solve doesn't count, and fastest is sorted by time from unlock", () => {
  const q = daily(0);
  const late = { ...solve(0, BOB), at: (D0 + 1) * DAY + 10 };
  const ledger = tally([q], [solve(0, ALICE, 90_000), late], []);
  assert.deepEqual(ledger.quests.get("d0")?.finishers, [ALICE]);
  const ps = [solve(0, BOB, 300_000), solve(0, ALICE, 90_000)];
  assert.deepEqual(fastest(q, ps, tally([q], ps, [])), [
    { wallet: ALICE, ms: 90_000 },
    { wallet: BOB, ms: 300_000 },
  ]);
});
