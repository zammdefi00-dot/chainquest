// Checks the admin password. The password lives only in the hosting environment
// (CQ_ADMIN_PASSWORD), never in the repo or the site bundle.
//
// The stats on the admin page are read from public on-chain tables, so this gate keeps
// casual visitors off the page; it does not guard secret data.
import { sha256 } from "@noble/hashes/sha2.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const same = (a: string, b: string) => {
  const x = sha256(utf8ToBytes(a));
  const y = sha256(utf8ToBytes(b));
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
};

export async function POST(req: Request) {
  const want = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CQ_ADMIN_PASSWORD;
  if (!want) return json({ ok: false, reason: "admin not configured" }, 503);
  let got = "";
  try {
    got = String(((await req.json()) as { password?: unknown }).password ?? "");
  } catch {
    return json({ ok: false, reason: "bad request" }, 400);
  }
  if (!same(got, want.trim())) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return json({ ok: false, reason: "wrong password" }, 401);
  }
  return json({ ok: true }, 200);
}
