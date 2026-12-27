import "./polyfill";
import iqlabs from "@iqlabs-official/solana-sdk";
import { Connection } from "@solana/web3.js";

export const RPC_URL: string =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_RPC_URL) || "https://api.devnet.solana.com";

iqlabs.setRpcUrl(RPC_URL);
export const connection = new Connection(RPC_URL, "confirmed");
export { iqlabs };

/** The on-chain database every ChainQuest client reads and writes. */
export const DB = "chainquest-v1";
export const TABLES = {
  quests: { seed: "quests", name: "Quests", cols: ["id", "creator", "title", "blurb", "mode", "place", "lat", "lng", "rarity", "xp", "host", "arena", "starts", "ends", "steps", "v"] },
  proofs: { seed: "proofs", name: "Proofs", cols: ["id", "quest", "step", "player", "kind", "sig", "media", "lat", "lng", "at"] },
  players: { seed: "players", name: "Players", cols: ["id", "wallet", "name", "crest", "team", "at"] },
  reviews: { seed: "reviews", name: "Reviews", cols: ["id", "quest", "proof", "ok", "at"] },
} as const;
export type TableKey = keyof typeof TABLES;

/** Gentle on the free public RPC, which blocks clients that go faster. */
export const WRITE_SPEED = { maxRps: 5, maxConcurrency: 4, maxConcurrencyUpload: 3 };

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddr = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
export const short = (a: string) => (a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);

export function friendly(err: unknown): string {
  const m = err instanceof Error ? err.message : String(err ?? "");
  if (/reject|denied|cancel/i.test(m)) return "You cancelled in your wallet.";
  if (/429|too many requests/i.test(m)) return "Solana is busy right now. Try again in a moment.";
  if (/insufficient|lamports|0x1\b|debit an account|prior credit|AccountNotFound|pay transaction fees/i.test(m)) {
    if (typeof window !== "undefined") window.dispatchEvent(new Event("cq:need-fuel"));
    return "Your wallet needed a little devnet SOL. We're adding some now. Try again in a few seconds.";
  }
  if (/failed to fetch|network|timeout/i.test(m)) return "Connection problem. Check your internet and try again.";
  if (/db_root not found|table not found/i.test(m)) return "ChainQuest's database isn't set up on this network yet.";
  return m.length > 160 ? `${m.slice(0, 160)}…` : m || "Something went wrong.";
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
