// Saves a copy of every ChainQuest table to public/snapshot/, so the site can show all quests
// at once instead of reading each row from Solana on a first visit. Browsers still read any
// rows newer than the snapshot from Solana. Run before deploying:
//   npm run snapshot
import { mkdirSync, writeFileSync } from "node:fs";
import { DB, TABLES, type TableKey } from "../src/chain/net.ts";
import { loadTable } from "../src/chain/store.ts";

const mem = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };

mkdirSync("public/snapshot", { recursive: true });
for (const t of Object.keys(TABLES) as TableKey[]) {
  let last = "";
  // loadTable stops early when the network is busy; keep going until a pass brings nothing new.
  for (let pass = 0; pass < 20; pass++) {
    await loadTable(t);
    const now = JSON.parse(mem.get(`cq:${DB}:${t}`) ?? "{}").newest ?? "";
    if (now === last) break;
    last = now;
  }
  const cache = JSON.parse(mem.get(`cq:${DB}:${t}`) ?? "null");
  if (!cache?.newest) {
    console.log(t, "empty, skipped");
    continue;
  }
  delete cache.local;
  writeFileSync(`public/snapshot/${t}.json`, JSON.stringify(cache));
  console.log(t, cache.rows.length, "rows");
}
