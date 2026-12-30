// The Daily Riddle: one riddle for everyone each day (UTC), and streaks for solving it day after day.
//
// Daily riddles are ordinary quests published ahead of time by one wallet, DAILY_AUTHORITY. Each
// riddle is sealed with a key for its day. /api/daily hands out a day's key only once that day
// has begun, so nobody can read tomorrow's riddle early, even straight from the chain.
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import type { Ledger } from "./score";
import type { Proof, Quest } from "./types";

export const DAILY_AUTHORITY = "CDak2Rrut6UoEdAYLgfNFy3Thve7PdFgnt8bREwgMge";
export const DAY = 86_400_000;

/** Days since 1970-01-01, in UTC. */
export const dayOf = (t: number) => Math.floor(t / DAY);
export const dayLabel = (day: number) => new Date(day * DAY).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

export const isDaily = (q: Quest) => q.creator === DAILY_AUTHORITY;

/** The password that seals a day's riddle. Only the server knows the seed. */
export const dailyKey = (seed: string, day: number) => bytesToHex(hmac(sha256, utf8ToBytes(seed), utf8ToBytes(`chainquest/daily/v1|${day}`)));

/** Daily riddles by day. If two share a day, the first published wins. */
export function dailyByDay(quests: Quest[]): Map<number, Quest> {
  const m = new Map<number, Quest>();
  for (const q of [...quests].filter(isDaily).sort((a, b) => a.created - b.created)) {
    const d = dayOf(q.starts);
    if (q.starts && !m.has(d)) m.set(d, q);
  }
  return m;
}

const finished = (ledger: Ledger, q: Quest, wallet: string) => ledger.quests.get(q.id)?.finishers.includes(wallet) ?? false;

export type Streak = { current: number; best: number; today: boolean };

/**
 * Days in a row a wallet solved the daily riddle. A day with no riddle doesn't break a streak, and
 * today's riddle still being open doesn't either: the streak is alive until today ends.
 */
export function streakOf(wallet: string, byDay: Map<number, Quest>, ledger: Ledger, now = Date.now()): Streak {
  const today = dayOf(now);
  const days = [...byDay.keys()].filter((d) => d <= today).sort((a, b) => a - b);
  let run = 0;
  let best = 0;
  for (const d of days) {
    if (finished(ledger, byDay.get(d)!, wallet)) best = Math.max(best, ++run);
    else if (d !== today) run = 0;
  }
  const solvedToday = byDay.has(today) && finished(ledger, byDay.get(today)!, wallet);
  return { current: run, best, today: solvedToday };
}

/** Everyone who solved a daily riddle, fastest first, with how long they took from the unlock. */
export function fastest(q: Quest, proofs: Proof[], ledger: Ledger): { wallet: string; ms: number }[] {
  const last = q.steps.length - 1;
  const done = new Map<string, number>();
  for (const p of proofs) {
    if (p.quest !== q.id || p.step !== last || !ledger.valid.has(p.id)) continue;
    const prev = done.get(p.player);
    if (prev == null || p.at < prev) done.set(p.player, p.at);
  }
  return [...done.entries()].map(([wallet, at]) => ({ wallet, ms: Math.max(0, at - q.starts) })).sort((a, b) => a.ms - b.ms);
}

/** Longest current streaks across all players. */
export function topStreaks(byDay: Map<number, Quest>, ledger: Ledger, now = Date.now()): { wallet: string; streak: Streak }[] {
  const wallets = new Set<string>();
  for (const q of byDay.values()) for (const w of ledger.quests.get(q.id)?.finishers ?? []) wallets.add(w);
  return [...wallets]
    .map((wallet) => ({ wallet, streak: streakOf(wallet, byDay, ledger, now) }))
    .filter((s) => s.streak.current > 0)
    .sort((a, b) => b.streak.current - a.streak.current || b.streak.best - a.streak.best);
}

export const solveTime = (ms: number) => {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};
