// Proof of a solved step, checkable by anyone without a server.
//
// The creator turns each answer (or QR secret) into an ed25519 key pair and
// publishes only the public half, the step's "lock". A player who knows the
// answer derives the same private key and signs a message naming their own
// wallet. Anyone can verify that signature against the lock, nobody can copy
// it for another wallet, and the answer itself never touches the chain.
import { ed25519 } from "@noble/curves/ed25519.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";

/** Answers match however the player types them: case, accents, spacing and punctuation are ignored. */
export function normalize(answer: string): string {
  return answer
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

const seedFor = (quest: string, step: number, answer: string) =>
  sha256(utf8ToBytes(`chainquest/lock/v1|${quest}|${step}|${normalize(answer)}`));

/** The public lock for a step's answer. Safe to publish. */
export function lockFor(quest: string, step: number, answer: string): string {
  return bytesToHex(ed25519.getPublicKey(seedFor(quest, step, answer)));
}

/** True when the guess opens the lock. Runs locally, nothing is sent. */
export function opens(lock: string, quest: string, step: number, guess: string): boolean {
  return lockFor(quest, step, guess) === lock.toLowerCase();
}

const claimFor = (quest: string, step: number, wallet: string) =>
  utf8ToBytes(`chainquest/claim/v1|${quest}|${step}|${wallet}`);

/** Signs the claim "this wallet solved this step" with the answer's key. */
export function claim(quest: string, step: number, answer: string, wallet: string): string {
  return bytesToHex(ed25519.sign(claimFor(quest, step, wallet), seedFor(quest, step, answer)));
}

/** Checks a published claim against the step's lock. */
export function verifyClaim(lock: string, quest: string, step: number, wallet: string, sig: string): boolean {
  try {
    return ed25519.verify(hexToBytes(sig), claimFor(quest, step, wallet), hexToBytes(lock));
  } catch {
    return false;
  }
}

/** The password that seals the clue after a step: only someone who solved that step can read on. */
export const sealKey = (quest: string, step: number, answer: string) =>
  `chainquest/seal/v1|${quest}|${step}|${normalize(answer)}`;

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Random text from an alphabet without look-alike characters (no 0/O, 1/I/L). */
export function randomCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** A QR checkpoint secret, e.g. "K7QM-4XHT-9WPA". */
export const qrSecret = () => randomCode(12).replace(/(.{4})(?=.)/g, "$1-");

/** A short id for quests and rows. */
export const newId = () => randomCode(10).toLowerCase();

/** Great-circle distance in metres. */
export function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
