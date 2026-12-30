// Everything a player or creator writes to Solana.
import { iqlabs } from "./net";
import { claim, lockFor, newId, normalize, qrSecret, sealKey } from "./proof";
import { dayOf } from "./daily";
import { inscribe, writeRow, type Signer } from "./store";
import type { Mode, Quest, Rarity, Sealed, Step, StepKind } from "./types";

const enc = new TextEncoder();
const dec = new TextDecoder();

export type DraftStep = {
  title: string;
  kind: StepKind;
  clue: string;
  hint: string;
  /** Riddle answer. For QR steps this is generated. */
  answer: string;
  at: { lat: number; lng: number; r: number } | null;
};

export type Draft = {
  title: string;
  blurb: string;
  mode: Mode;
  place: string;
  lat: number | null;
  lng: number | null;
  rarity: Rarity;
  xp: number;
  host: string;
  arena: boolean;
  starts: number;
  ends: number;
  /** Lock each clue behind the previous step's answer. */
  sealClues: boolean;
  steps: DraftStep[];
};

export const blankStep = (kind: StepKind = "answer"): DraftStep => ({
  title: "",
  kind,
  clue: "",
  hint: "",
  answer: kind === "qr" ? qrSecret() : "",
  at: null,
});

/** What the creator keeps after publishing: QR secrets to print and answers for reference. */
export type CreatorKit = { id: string; tx: string; secrets: { step: number; title: string; kind: StepKind; secret: string }[] };

export async function publishQuest(signer: Signer, d: Draft, onProgress?: (p: number) => void): Promise<CreatorKit> {
  const id = newId();
  const steps: Step[] = [];
  const secrets: CreatorKit["secrets"] = [];
  for (let i = 0; i < d.steps.length; i++) {
    const s = d.steps[i];
    const prev = d.steps[i - 1];
    const step: Step = { title: s.title.trim() || `Step ${i + 1}`, kind: s.kind };
    if (s.hint.trim()) step.hint = s.hint.trim();
    const clue = s.clue.trim();
    // A clue can only be sealed behind a step that has a secret: a riddle answer or a QR code.
    if (clue && d.sealClues && prev && (prev.kind === "answer" || prev.kind === "qr")) {
      step.sealed = await iqlabs.crypto.passwordEncrypt(sealKey(id, i - 1, prev.answer), enc.encode(clue));
    } else if (clue) {
      step.clue = clue;
    }
    if (s.kind === "answer" || s.kind === "qr") {
      if (!normalize(s.answer)) throw new Error(`Step ${i + 1} needs an answer.`);
      step.lock = lockFor(id, i, s.answer);
      secrets.push({ step: i, title: step.title, kind: s.kind, secret: s.answer });
    }
    if (s.kind === "place") {
      if (!s.at) throw new Error(`Step ${i + 1} needs a location. Tap the map to set it.`);
      step.at = { lat: +s.at.lat.toFixed(6), lng: +s.at.lng.toFixed(6), r: Math.round(s.at.r) };
    }
    steps.push(step);
  }
  const row = {
    id,
    creator: signer.publicKey.toBase58(),
    title: d.title.trim(),
    blurb: d.blurb.trim(),
    mode: d.mode,
    place: d.place.trim(),
    lat: d.lat,
    lng: d.lng,
    rarity: d.rarity,
    xp: d.xp,
    host: d.host.trim(),
    arena: d.arena,
    starts: d.starts,
    ends: d.ends,
    steps: JSON.stringify(steps),
    v: 1,
  };
  const tx = await writeRow("quests", signer, row, onProgress);
  saveKit({ id, tx, secrets });
  return { id, tx, secrets };
}

// The creator's secrets stay in this browser only. They are what lets them print QR codes later.
const kitKey = (id: string) => `cq:kit:${id}`;
export const saveKit = (k: CreatorKit) => localStorage.setItem(kitKey(k.id), JSON.stringify(k));
export const loadKit = (id: string): CreatorKit | null => {
  try {
    return JSON.parse(localStorage.getItem(kitKey(id)) ?? "null");
  } catch {
    return null;
  }
};

// A player's solved answers, kept locally so sealed clues stay open when they come back.
const keysKey = (quest: string) => `cq:keys:${quest}`;
export function knownAnswers(quest: string): Record<number, string> {
  try {
    return JSON.parse(localStorage.getItem(keysKey(quest)) ?? "{}");
  } catch {
    return {};
  }
}
export function rememberAnswer(quest: string, step: number, answer: string) {
  localStorage.setItem(keysKey(quest), JSON.stringify({ ...knownAnswers(quest), [step]: answer }));
}

/** Opens a sealed clue with the previous step's answer. Returns null when it doesn't fit. */
export async function unseal(q: Quest, index: number, prevAnswer: string): Promise<string | null> {
  const s: Sealed | undefined = q.steps[index]?.sealed;
  if (!s) return q.steps[index]?.clue ?? null;
  try {
    return dec.decode(await iqlabs.crypto.passwordDecrypt(sealKey(q.id, index - 1, prevAnswer), s.salt, s.iv, s.ciphertext));
  } catch {
    return null;
  }
}

/** Opens a Daily Riddle with its day's key. "locked" until the day begins, null if it can't be opened. */
export async function openDaily(q: Quest): Promise<string | "locked" | null> {
  const s = q.steps[0]?.sealed;
  if (!s) return q.steps[0]?.clue ?? null;
  const day = dayOf(q.starts);
  if (Date.now() < q.starts) return "locked"; // no need to ask: the server won't open it yet
  const cacheKey = `cq:daily-key:${day}`;
  let key = localStorage.getItem(cacheKey);
  if (!key) {
    const res = await fetch(`/api/daily?day=${day}`);
    if (res.status === 403) return "locked";
    if (!res.ok) return null;
    key = ((await res.json()) as { key?: string }).key ?? null;
    if (!key) return null;
    localStorage.setItem(cacheKey, key);
  }
  try {
    return dec.decode(await iqlabs.crypto.passwordDecrypt(key, s.salt, s.iv, s.ciphertext));
  } catch {
    localStorage.removeItem(cacheKey);
    return null;
  }
}

const base = (q: Quest, step: number, signer: Signer, kind: StepKind) => ({
  id: newId(),
  quest: q.id,
  step,
  player: signer.publicKey.toBase58(),
  kind,
  at: Date.now(),
});

/** Riddle answers and QR secrets: proves the answer without revealing it. */
export async function submitSecret(signer: Signer, q: Quest, step: number, answer: string, onProgress?: (p: number) => void) {
  const kind = q.steps[step].kind;
  const row = { ...base(q, step, signer, kind), sig: claim(q.id, step, answer, signer.publicKey.toBase58()) };
  const tx = await writeRow("proofs", signer, row, onProgress);
  rememberAnswer(q.id, step, answer);
  return tx;
}

export async function submitPlace(signer: Signer, q: Quest, step: number, pos: { lat: number; lng: number }, onProgress?: (p: number) => void) {
  const row = { ...base(q, step, signer, "place"), lat: +pos.lat.toFixed(6), lng: +pos.lng.toFixed(6) };
  return writeRow("proofs", signer, row, onProgress);
}

export async function submitPhoto(signer: Signer, q: Quest, step: number, photo: { dataUrl: string; mime: string }, onProgress?: (p: number) => void) {
  const media = await inscribe(signer, photo.dataUrl, `proof.${photo.mime.split("/")[1]}`, photo.mime, (p) => onProgress?.(p * 0.8));
  const row = { ...base(q, step, signer, "photo"), media };
  return writeRow("proofs", signer, row, (p) => onProgress?.(80 + p * 0.2));
}

export function review(signer: Signer, quest: string, proof: string, ok: boolean) {
  return writeRow("reviews", signer, { id: newId(), quest, proof, ok, at: Date.now() });
}

export function saveProfile(signer: Signer, p: { name: string; crest: number; team: string }) {
  return writeRow("players", signer, { id: newId(), wallet: signer.publicKey.toBase58(), name: p.name.trim().slice(0, 24), crest: p.crest, team: p.team.trim().slice(0, 32), at: Date.now() });
}

/** Shrinks a photo to a small WebP so it's cheap to inscribe. */
export async function compressPhoto(file: File, maxSide = 720): Promise<{ dataUrl: string; mime: string; bytes: number }> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  for (const quality of [0.62, 0.5, 0.38]) {
    let dataUrl = c.toDataURL("image/webp", quality);
    let mime = "image/webp";
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = c.toDataURL("image/jpeg", quality);
      mime = "image/jpeg";
    }
    const bytes = Math.round((dataUrl.length * 3) / 4);
    if (bytes < 70_000 || quality === 0.38) return { dataUrl, mime, bytes };
  }
  throw new Error("Couldn't compress the photo.");
}
