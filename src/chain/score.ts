// Turns the raw on-chain rows into XP, levels, achievements and leaderboards.
// Everything here is recomputed from public data, so any client gets the same result.
import { metres, verifyClaim } from "./proof";
import type { Proof, Quest, Rarity, Review, StepKind } from "./types";

export type Achievement = { id: string; name: string; rarity: Rarity; blurb: string };

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-step", name: "First Footprint", rarity: "common", blurb: "Complete any quest step." },
  { id: "questbound", name: "Questbound", rarity: "uncommon", blurb: "Finish your first quest." },
  { id: "keeper", name: "Keeper of Keys", rarity: "uncommon", blurb: "Scan 3 QR checkpoints." },
  { id: "maker", name: "Questmaker", rarity: "uncommon", blurb: "Create a quest." },
  { id: "riddler", name: "Riddle Breaker", rarity: "rare", blurb: "Solve 10 riddles." },
  { id: "pathfinder", name: "Pathfinder", rarity: "rare", blurb: "Finish 3 field quests." },
  { id: "crowd", name: "Crowd Puller", rarity: "rare", blurb: "Players finish your quests 10 times." },
  { id: "first-blood", name: "First Blood", rarity: "epic", blurb: "Be the first to finish a quest." },
  { id: "epic-run", name: "Epic Run", rarity: "epic", blurb: "Finish an epic quest." },
  { id: "legend", name: "Legend", rarity: "legendary", blurb: "Finish a legendary quest." },
];

/** Total XP needed to reach a level. Level 2 at 100, level 5 at 1,120, level 10 at 5,220. */
export const xpForLevel = (level: number) => {
  const n = Math.max(0, level - 1);
  return 60 * n * n + 40 * n;
};

export function levelOf(xp: number): { level: number; into: number; span: number } {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const floor = xpForLevel(level);
  return { level, into: xp - floor, span: xpForLevel(level + 1) - floor };
}

export const stepXp = (q: Quest) => Math.round(q.xp / Math.max(1, q.steps.length));
export const finishBonus = (q: Quest) => Math.round(q.xp * 0.25);

export type Standing = {
  wallet: string;
  xp: number;
  steps: number;
  byKind: Record<StepKind, number>;
  /** Quest ids this player finished, in order of finishing. */
  finished: string[];
  /** Quest id -> indexes of the steps done. */
  progress: Record<string, number[]>;
  achievements: string[];
};

export type QuestStats = { players: number; finishers: string[]; firstAt: number | null };

export type Ledger = {
  players: Map<string, Standing>;
  quests: Map<string, QuestStats>;
  teams: Map<string, number>;
  /** Proofs waiting for the quest creator's review (photo steps). */
  pending: Proof[];
  /** Proofs that count, by id. */
  valid: Set<string>;
};

const blank = (wallet: string): Standing => ({
  wallet,
  xp: 0,
  steps: 0,
  byKind: { answer: 0, qr: 0, place: 0, photo: 0 },
  finished: [],
  progress: {},
  achievements: [],
});

/** Does this proof count, given the quest and the creator's reviews? */
export function judge(q: Quest, p: Proof, reviews: Map<string, Review>): "ok" | "pending" | "rejected" | "bad" {
  const step = q.steps[p.step];
  if (!step || step.kind !== p.kind) return "bad";
  if (q.ends && p.at > q.ends) return "bad";
  if (q.starts && p.at < q.starts - 5 * 60_000) return "bad";
  if (p.payer && p.payer !== p.player && (p.kind === "place" || p.kind === "photo")) return "bad";
  switch (step.kind) {
    case "answer":
    case "qr":
      return step.lock && p.sig && verifyClaim(step.lock, q.id, p.step, p.player, p.sig) ? "ok" : "bad";
    case "place": {
      if (!step.at || p.lat == null || p.lng == null) return "bad";
      // GPS is self-reported, so this only stops honest mistakes. The slack covers phone accuracy.
      return metres(step.at, { lat: p.lat, lng: p.lng }) <= step.at.r + 50 ? "ok" : "bad";
    }
    case "photo": {
      if (!p.media) return "bad";
      const r = reviews.get(p.id);
      if (!r) return "pending";
      return r.ok ? "ok" : "rejected";
    }
  }
}

/** Builds the ledger. Rows can come in any order; within a step only a player's first valid proof counts. */
export function tally(quests: Quest[], proofs: Proof[], reviewRows: Review[], teamOf: (wallet: string) => string = () => ""): Ledger {
  const byId = new Map(quests.map((q) => [q.id, q]));
  // Only the quest's creator can review its proofs; later reviews replace earlier ones.
  const reviews = new Map<string, Review>();
  for (const r of [...reviewRows].sort((a, b) => a.at - b.at)) {
    const q = byId.get(r.quest);
    if (q && r.payer === q.creator) reviews.set(r.proof, r);
  }
  const players = new Map<string, Standing>();
  const quests_ = new Map<string, QuestStats>(quests.map((q) => [q.id, { players: 0, finishers: [], firstAt: null }]));
  const teams = new Map<string, number>();
  const pending: Proof[] = [];
  const valid = new Set<string>();
  const seenPlayer = new Set<string>();

  for (const p of [...proofs].sort((a, b) => a.at - b.at)) {
    const q = byId.get(p.quest);
    if (!q) continue;
    const verdict = judge(q, p, reviews);
    if (verdict === "pending") pending.push(p);
    if (verdict !== "ok") continue;
    const s = players.get(p.player) ?? blank(p.player);
    players.set(p.player, s);
    const done = (s.progress[q.id] ??= []);
    if (done.includes(p.step)) continue;
    done.push(p.step);
    valid.add(p.id);
    const stats = quests_.get(q.id)!;
    if (!seenPlayer.has(`${q.id}|${p.player}`)) {
      seenPlayer.add(`${q.id}|${p.player}`);
      stats.players++;
    }
    let gain = stepXp(q);
    s.steps++;
    s.byKind[p.kind]++;
    if (done.length === q.steps.length) {
      gain += finishBonus(q);
      s.finished.push(q.id);
      if (stats.finishers.length === 0) stats.firstAt = p.at;
      stats.finishers.push(p.player);
    }
    s.xp += gain;
    const team = q.arena ? teamOf(p.player) : "";
    if (team) teams.set(team, (teams.get(team) ?? 0) + gain);
  }

  // Creators show up on the board even before they play.
  for (const q of quests) if (!players.has(q.creator)) players.set(q.creator, blank(q.creator));

  for (const s of players.values()) {
    const fin = s.finished.map((id) => byId.get(id)!);
    const made = quests.filter((q) => q.creator === s.wallet);
    const crowd = made.reduce((n, q) => n + (quests_.get(q.id)?.finishers.filter((w) => w !== s.wallet).length ?? 0), 0);
    const has: Record<string, boolean> = {
      "first-step": s.steps > 0,
      questbound: fin.length > 0,
      keeper: s.byKind.qr >= 3,
      maker: made.length > 0,
      riddler: s.byKind.answer >= 10,
      pathfinder: fin.filter((q) => q.mode === "field").length >= 3,
      crowd: crowd >= 10,
      "first-blood": fin.some((q) => quests_.get(q.id)?.finishers[0] === s.wallet),
      "epic-run": fin.some((q) => q.rarity === "epic"),
      legend: fin.some((q) => q.rarity === "legendary"),
    };
    s.achievements = ACHIEVEMENTS.filter((a) => has[a.id]).map((a) => a.id);
  }

  return { players, quests: quests_, teams, pending, valid };
}

export const ranked = (ledger: Ledger) => [...ledger.players.values()].sort((a, b) => b.xp - a.xp || b.steps - a.steps);
