// Reading and writing ChainQuest's tables on Solana through the IQ Labs SDK.
//
// Rows are immutable once inscribed, so each one is fetched once and kept in
// localStorage. A refresh only asks Solana for signatures newer than the
// newest one we already have.
import { PublicKey, type VersionedTransactionResponse } from "@solana/web3.js";
import { DB, TABLES, WRITE_SPEED, connection, iqlabs, sleep, type TableKey } from "./net";

export type RawRow = {
  tx: string;
  /** Wallet that signed and paid for the transaction. */
  payer: string;
  /** Block time in ms: when Solana recorded the row, which the writer can't fake. */
  time: number;
  data: Record<string, unknown>;
};

type Cache = { v: 1; newest: string | null; rows: RawRow[]; skip: string[]; local?: string[] };

const cacheKey = (t: TableKey) => `cq:${DB}:${t}`;
const readCache = (t: TableKey): Cache => {
  try {
    const c = JSON.parse(localStorage.getItem(cacheKey(t)) ?? "") as Cache;
    if (c.v === 1) return c;
  } catch {
    /* no cache yet */
  }
  return { v: 1, newest: null, rows: [], skip: [] };
};
const writeCache = (t: TableKey, c: Cache) => {
  try {
    localStorage.setItem(cacheKey(t), JSON.stringify(c));
  } catch {
    /* storage full: still works, just slower next time */
  }
};

const seed = (s: string) => iqlabs.utils.toSeedBytes(s);
export const rootPda = () => iqlabs.contract.getDbRootPda(seed(DB), iqlabs.contract.PROGRAM_ID);
export const tablePda = (t: TableKey) => iqlabs.contract.getTablePda(rootPda(), seed(TABLES[t].seed), iqlabs.contract.PROGRAM_ID);

const isBusy = (err: unknown) => /429|too many|timeout|fetch|network|503|502/i.test(String(err));

/** Retries a call. With onlyBusy, gives up at once on errors that aren't the network being busy. */
async function withRetry<T>(fn: () => Promise<T>, tries = 5, onlyBusy = false): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (err) {
      const busy = isBusy(err);
      if (i >= tries - 1 || (onlyBusy && !busy)) throw err;
      await sleep((busy ? 1500 : 600) * (i + 1));
    }
  }
}

function payerOf(tx: VersionedTransactionResponse): string {
  // The fee payer is always the first account key, whatever the transaction version.
  const msg = tx.transaction.message as unknown as { staticAccountKeys?: PublicKey[]; accountKeys?: PublicKey[] };
  const key = msg.staticAccountKeys?.[0] ?? msg.accountKeys?.[0];
  return key ? new PublicKey(key).toBase58() : "";
}

async function readRow(sig: string): Promise<RawRow | null> {
  const tx = await withRetry(() => connection.getTransaction(sig, { maxSupportedTransactionVersion: 1, commitment: "confirmed" }));
  if (!tx || tx.meta?.err) return null;
  let data: string | null = null;
  try {
    ({ data } = await withRetry(() => iqlabs.reader.readUserInventoryCodeInFromTx(tx, { maxRps: 3, maxConcurrency: 2 }), 4, true));
  } catch (err) {
    if (isBusy(err)) throw err; // try again on the next refresh, don't mark it as "not a row"
    return null; // the table's creation, or another instruction that isn't a row
  }
  if (!data) return null;
  try {
    const parsed = JSON.parse(data);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return { tx: sig, payer: payerOf(tx), time: (tx.blockTime ?? Date.now() / 1000) * 1000, data: parsed };
  } catch {
    return null;
  }
}

/**
 * A copy of each table ships with the site (public/snapshot, made by `npm run snapshot`), so a
 * first visit shows everything at once instead of reading every row from Solana. It is only used
 * when it is at least as new as what this browser already has; newer rows still come from Solana.
 */
async function fromSnapshot(t: TableKey, cache: Cache): Promise<Cache> {
  if (typeof window === "undefined") return cache;
  try {
    const res = await fetch(`/snapshot/${t}.json`, { cache: "no-cache" });
    if (!res.ok) return cache;
    const snap = (await res.json()) as Cache;
    if (snap?.v !== 1 || !Array.isArray(snap.rows) || !snap.newest) return cache;
    const has = new Set([...snap.rows.map((r) => r.tx), ...(snap.skip ?? [])]);
    if (cache.newest && !has.has(cache.newest)) return cache; // this browser is already ahead
    const local = new Set(cache.local ?? []);
    const mine = cache.rows.filter((r) => local.has(r.tx) && !has.has(r.tx));
    if (cache.newest === snap.newest && !mine.length) return cache;
    const next: Cache = { v: 1, newest: snap.newest, rows: [...snap.rows, ...mine], skip: snap.skip ?? [], local: mine.map((r) => r.tx) };
    writeCache(t, next);
    return next;
  } catch {
    return cache;
  }
}

/** Shows a table from this browser's cache or the shipped snapshot, without touching Solana. */
export async function primeTable(t: TableKey, onRows?: (rows: RawRow[]) => void): Promise<void> {
  const cache = readCache(t);
  if (cache.rows.length) onRows?.(cache.rows);
  const next = await fromSnapshot(t, cache);
  if (next !== cache) onRows?.(next.rows);
}

/** How many rows are read from Solana at the same time. */
const PARALLEL = 4;

/** Every row of a table, oldest first. Calls back as new rows arrive so pages can fill in progressively. */
export async function loadTable(t: TableKey, onRows?: (rows: RawRow[]) => void): Promise<RawRow[]> {
  const cache = await fromSnapshot(t, readCache(t));
  if (cache.rows.length) onRows?.(cache.rows);
  const pda = tablePda(t);
  // Rows we wrote ourselves are shown at once but re-read from Solana, which has the true time.
  const local = new Set(cache.local ?? []);
  const known = new Set([...cache.rows.map((r) => r.tx).filter((tx) => !local.has(tx)), ...cache.skip]);

  // Newest first, page back until we reach the newest row we had already read.
  const fresh: string[] = [];
  let before: string | undefined;
  for (;;) {
    const page = await withRetry(() => connection.getSignaturesForAddress(pda, { before, limit: 1000 }));
    let reachedKnown = false;
    for (const s of page) {
      if (s.signature === cache.newest) {
        reachedKnown = true;
        break;
      }
      if (!s.err && !known.has(s.signature)) fresh.push(s.signature);
    }
    if (reachedKnown || page.length < 1000) break;
    before = page[page.length - 1].signature;
  }
  if (!fresh.length) return cache.rows;

  const ordered = fresh.reverse(); // oldest first
  // Read a few rows at a time, but keep them in order so `newest` never skips past a gap.
  for (let i = 0; i < ordered.length; i += PARALLEL) {
    const batch = ordered.slice(i, i + PARALLEL);
    const got = await Promise.all(batch.map((sig) => readRow(sig).catch(() => undefined)));
    let stop = false;
    batch.forEach((sig, j) => {
      if (stop) return;
      const row = got[j];
      if (row === undefined) return void (stop = true); // network trouble: keep what we have, try the rest next time
      if (row) {
        const at = cache.rows.findIndex((r) => r.tx === sig);
        if (at >= 0) cache.rows[at] = row;
        else cache.rows.push(row);
      } else cache.skip.push(sig);
      cache.local = (cache.local ?? []).filter((tx) => tx !== sig);
      cache.newest = sig;
    });
    writeCache(t, cache);
    onRows?.(cache.rows);
    if (stop) break;
  }
  return cache.rows;
}

/** Puts a row we just wrote into the cache so it shows up without waiting for a refresh. */
export function remember(t: TableKey, row: RawRow) {
  const cache = readCache(t);
  if (cache.rows.some((r) => r.tx === row.tx)) return;
  cache.rows.push(row);
  cache.local = [...(cache.local ?? []), row.tx];
  writeCache(t, cache);
}

export type Signer = Parameters<typeof iqlabs.writer.writeRow>[1] & { publicKey: PublicKey };

/** Inscribes one row. Returns its transaction signature. */
export async function writeRow(t: TableKey, signer: Signer, row: Record<string, unknown>, onProgress?: (pct: number) => void): Promise<string> {
  const sig = await iqlabs.writer.writeRow(connection, signer, DB, TABLES[t].seed, JSON.stringify(row), false, undefined, {
    speed: WRITE_SPEED,
    onProgress,
  });
  remember(t, { tx: sig, payer: signer.publicKey.toBase58(), time: Date.now(), data: row });
  return sig;
}

/** Inscribes a file (a photo as a data URL) and returns its transaction signature. */
export function inscribe(signer: Signer, dataUrl: string, filename: string, mime: string, onProgress?: (pct: number) => void) {
  return iqlabs.writer.codeIn({ connection, signer }, dataUrl, filename, 0, mime, onProgress, WRITE_SPEED);
}

const mediaCache = new Map<string, Promise<string | null>>();
/** Reads an inscribed file back, e.g. a photo proof. */
export function readMedia(sig: string): Promise<string | null> {
  if (!mediaCache.has(sig)) {
    mediaCache.set(
      sig,
      withRetry(() => iqlabs.reader.readCodeIn(sig, { maxRps: 3, maxConcurrency: 3 })).then((r) => r.data, () => null),
    );
  }
  return mediaCache.get(sig)!;
}

export const tableReady = async (t: TableKey) => !!(await connection.getAccountInfo(tablePda(t)));

/** Which tables exist on-chain, in one call. */
export async function existingTables(keys: TableKey[]): Promise<Set<TableKey>> {
  const infos = await withRetry(() => connection.getMultipleAccountsInfo(keys.map(tablePda)));
  return new Set(keys.filter((_, i) => !!infos[i]));
}
