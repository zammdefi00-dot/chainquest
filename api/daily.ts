// Hands out the key that opens a day's Daily Riddle, once that day (UTC) has begun.
// The seed lives only in the hosting environment (CQ_DAILY_SEED), never in the repo.
//
// Self-contained on purpose: the hosted function can't import files from src/. The key formula
// must match dailyKey in src/chain/daily.ts; tests/daily.test.ts checks that it does.
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

const DAY = 86_400_000;
export const dailyKey = (seed: string, day: number) => bytesToHex(hmac(sha256, utf8ToBytes(seed), utf8ToBytes(`chainquest/daily/v1|${day}`)));

const json = (body: unknown, status: number, cache: string) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": cache } });

export async function GET(req: Request) {
  // Read through globalThis: the site build rewrites a bare process.env, and the local dev server runs this file through it.
  const seed = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CQ_DAILY_SEED;
  if (!seed) return json({ ok: false, reason: "daily riddle not configured" }, 503, "no-store");
  const day = Number(new URL(req.url).searchParams.get("day"));
  if (!Number.isInteger(day) || day < 0) return json({ ok: false, reason: "bad day" }, 400, "no-store");
  const now = Date.now();
  if (day > Math.floor(now / DAY)) return json({ ok: false, reason: "locked", opensIn: day * DAY - now }, 403, "no-store");
  return json({ ok: true, day, key: dailyKey(seed.trim(), day) }, 200, "public, max-age=3600, s-maxage=86400");
}
