export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
export type StepKind = "answer" | "qr" | "place" | "photo";
export type Mode = "field" | "online";

/** Encrypted text: the SDK's password mode, all hex. */
export type Sealed = { salt: string; iv: string; ciphertext: string };

export type Step = {
  title: string;
  kind: StepKind;
  /** Shown to everyone. Absent when the clue is sealed. */
  clue?: string;
  /** The clue, readable only with the previous step's answer. */
  sealed?: Sealed;
  /** Public key the answer or QR secret opens (answer and qr steps). */
  lock?: string;
  hint?: string;
  /** Where to stand (place steps). r is the radius in metres. */
  at?: { lat: number; lng: number; r: number };
};

export type Quest = {
  id: string;
  creator: string;
  title: string;
  blurb: string;
  mode: Mode;
  place: string;
  lat: number | null;
  lng: number | null;
  rarity: Rarity;
  xp: number;
  /** Who is hosting: a community, project or business. */
  host: string;
  /** Team competition: every finisher's XP also counts for their team. */
  arena: boolean;
  starts: number;
  ends: number;
  steps: Step[];
  created: number;
  tx: string;
};

export type Proof = {
  id: string;
  quest: string;
  step: number;
  player: string;
  kind: StepKind;
  /** Claim signature, for answer and qr steps. */
  sig?: string;
  /** Inscribed photo, for photo steps. */
  media?: string;
  lat?: number;
  lng?: number;
  at: number;
  tx: string;
  /** Wallet that paid for the row. Only present when it was looked up. */
  payer?: string;
};

export type Player = {
  wallet: string;
  name: string;
  crest: number;
  team: string;
  at: number;
};

export type Review = {
  id: string;
  quest: string;
  proof: string;
  ok: boolean;
  at: number;
  payer?: string;
};

export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];

export const RARITY_XP: Record<Rarity, number> = {
  common: 100,
  uncommon: 200,
  rare: 350,
  epic: 600,
  legendary: 1000,
};

export const STEP_LABEL: Record<StepKind, string> = {
  answer: "Riddle",
  qr: "QR checkpoint",
  place: "Location",
  photo: "Photo proof",
};
