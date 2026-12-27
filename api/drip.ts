// Auto-faucet: tops up a nearly empty devnet wallet so new players can play straight away.
// The faucet key lives only in the hosting environment (CQ_FAUCET_KEY), never in the repo.
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";

const AMOUNT = Math.round(0.05 * LAMPORTS_PER_SOL); // first IQ Labs write sets up the user account (~0.027 SOL once)
const LOW = Math.round(0.03 * LAMPORTS_PER_SOL);
const PER_IP_PER_HOUR = 3;
const byIp = new Map<string, number[]>();
const recent = new Map<string, number>(); // wallet -> last drip, stops double requests

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function POST(req: Request) {
  const key = process.env.CQ_FAUCET_KEY;
  if (!key) return json({ ok: false, reason: "faucet not configured" }, 503);

  let wallet: PublicKey;
  try {
    const body = (await req.json()) as { wallet?: string };
    wallet = new PublicKey(String(body.wallet ?? ""));
    if (!PublicKey.isOnCurve(wallet.toBytes())) throw new Error("not a wallet");
  } catch {
    return json({ ok: false, reason: "bad wallet" }, 400);
  }

  const now = Date.now();
  const w = wallet.toBase58();
  if (now - (recent.get(w) ?? 0) < 10 * 60_000) return json({ ok: true, skipped: "recent" });

  const connection = new Connection(process.env.RPC_URL || "https://api.devnet.solana.com", "confirmed");
  const balance = await connection.getBalance(wallet);
  if (balance >= LOW) return json({ ok: true, skipped: "has-sol", balance: balance / LAMPORTS_PER_SOL });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const hits = (byIp.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (hits.length >= PER_IP_PER_HOUR) return json({ ok: false, reason: "limit" }, 429);

  const faucet = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(key)));
  hits.push(now);
  byIp.set(ip, hits);
  recent.set(w, now);
  try {
    const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: faucet.publicKey, toPubkey: wallet, lamports: AMOUNT }));
    const sig = await connection.sendTransaction(tx, [faucet]);
    await connection.confirmTransaction(sig, "confirmed");
    return json({ ok: true, sig, amount: AMOUNT / LAMPORTS_PER_SOL });
  } catch (err) {
    recent.delete(w);
    console.error("drip failed", err instanceof Error ? err.message : err);
    return json({ ok: false, reason: "send failed" }, 502);
  }
}
