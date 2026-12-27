// Turns raw rows into typed records, dropping anything malformed or forged.
import type { RawRow } from "./store";
import { RARITIES, type Player, type Proof, type Quest, type Rarity, type Review, type Step, type StepKind } from "./types";

const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(+v) ? +v : null);
const KINDS: StepKind[] = ["answer", "qr", "place", "photo"];

function step(raw: unknown): Step | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  const kind = s.kind as StepKind;
  if (!KINDS.includes(kind)) return null;
  const out: Step = { title: str(s.title, 120) || "Untitled step", kind };
  if (typeof s.clue === "string") out.clue = str(s.clue, 1500);
  if (s.sealed && typeof s.sealed === "object") {
    const e = s.sealed as Record<string, unknown>;
    if (typeof e.salt === "string" && typeof e.iv === "string" && typeof e.ciphertext === "string")
      out.sealed = { salt: e.salt, iv: e.iv, ciphertext: e.ciphertext };
  }
  if (typeof s.lock === "string" && /^[0-9a-f]{64}$/i.test(s.lock)) out.lock = s.lock;
  if (typeof s.hint === "string") out.hint = str(s.hint, 300);
  if (s.at && typeof s.at === "object") {
    const a = s.at as Record<string, unknown>;
    const lat = num(a.lat), lng = num(a.lng), r = num(a.r);
    if (lat != null && lng != null) out.at = { lat, lng, r: Math.min(5000, Math.max(15, r ?? 60)) };
  }
  if ((kind === "answer" || kind === "qr") && !out.lock) return null;
  if (kind === "place" && !out.at) return null;
  return out;
}

export function toQuest(r: RawRow): Quest | null {
  const d = r.data;
  const id = str(d.id, 40);
  // The creator field must match the wallet that paid for the row, so nobody can publish in someone else's name.
  if (!id || str(d.creator, 60) !== r.payer) return null;
  let steps: Step[] = [];
  try {
    const parsed = typeof d.steps === "string" ? JSON.parse(d.steps) : d.steps;
    if (Array.isArray(parsed)) steps = parsed.map(step).filter((s): s is Step => !!s).slice(0, 12);
  } catch {
    return null;
  }
  if (!steps.length) return null;
  const rarity = (RARITIES.includes(d.rarity as Rarity) ? d.rarity : "common") as Rarity;
  return {
    id,
    creator: r.payer,
    title: str(d.title, 80) || "Untitled quest",
    blurb: str(d.blurb, 600),
    mode: d.mode === "field" ? "field" : "online",
    place: str(d.place, 80),
    lat: num(d.lat),
    lng: num(d.lng),
    rarity,
    xp: Math.min(5000, Math.max(10, num(d.xp) ?? 100)),
    host: str(d.host, 40),
    arena: d.arena === true || d.arena === "true",
    starts: num(d.starts) ?? 0,
    ends: num(d.ends) ?? 0,
    steps,
    created: r.time,
    tx: r.tx,
  };
}

export function toProof(r: RawRow): Proof | null {
  const d = r.data;
  const kind = d.kind as StepKind;
  const step = num(d.step);
  if (!KINDS.includes(kind) || step == null) return null;
  return {
    id: str(d.id, 40) || r.tx,
    quest: str(d.quest, 40),
    step,
    player: str(d.player, 60),
    kind,
    sig: str(d.sig, 200) || undefined,
    media: str(d.media, 120) || undefined,
    lat: num(d.lat) ?? undefined,
    lng: num(d.lng) ?? undefined,
    // Solana's clock, not the writer's.
    at: r.time,
    tx: r.tx,
    payer: r.payer,
  };
}

export function toPlayer(r: RawRow): Player | null {
  const d = r.data;
  if (str(d.wallet, 60) !== r.payer) return null;
  return {
    wallet: r.payer,
    name: str(d.name, 24).trim() || "",
    crest: Math.abs(Math.round(num(d.crest) ?? 0)) % 64,
    team: str(d.team, 32).trim(),
    at: r.time,
  };
}

export function toReview(r: RawRow): Review | null {
  const d = r.data;
  const proof = str(d.proof, 40);
  if (!proof) return null;
  return { id: str(d.id, 40) || r.tx, quest: str(d.quest, 40), proof, ok: d.ok === true || d.ok === "true", at: r.time, payer: r.payer };
}

/** Latest profile per wallet. */
export function latestPlayers(rows: Player[]): Map<string, Player> {
  const m = new Map<string, Player>();
  for (const p of [...rows].sort((a, b) => a.at - b.at)) m.set(p.wallet, p);
  return m;
}

/** A quest's id is claimed by the first row that used it; later rows with the same id are ignored. */
export function uniqueQuests(rows: Quest[]): Quest[] {
  const seen = new Set<string>();
  return [...rows].sort((a, b) => a.created - b.created).filter((q) => (seen.has(q.id) ? false : (seen.add(q.id), true)));
}
