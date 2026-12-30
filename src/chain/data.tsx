import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { dailyByDay, isDaily } from "./daily";
import { latestPlayers, toPlayer, toProof, toQuest, toReview, uniqueQuests } from "./model";
import { friendly } from "./net";
import { tally, type Ledger } from "./score";
import { existingTables, loadTable, primeTable, type RawRow } from "./store";
import type { Player, Proof, Quest, Review } from "./types";

type Data = {
  /** Every quest except Daily Riddles, for the lists. */
  quests: Quest[];
  /** Every quest, Daily Riddles included. */
  allQuests: Quest[];
  /** Daily Riddles by UTC day. */
  dailies: Map<number, Quest>;
  proofs: Proof[];
  players: Map<string, Player>;
  reviews: Review[];
  ledger: Ledger;
  loading: boolean;
  /** True once every table has been read at least once. */
  synced: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  nameOf: (wallet: string) => string;
};

const DataCtx = createContext<Data | null>(null);
const keep = <T,>(rows: RawRow[], f: (r: RawRow) => T | null) => rows.map(f).filter((x): x is T => x != null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [raw, setRaw] = useState<Record<"quests" | "proofs" | "players" | "reviews", RawRow[]>>({ quests: [], proofs: [], players: [], reviews: [] });
  const [loading, setLoading] = useState(true);
  const [synced, setSynced] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      // Quests first: they're what people see first.
      const order = ["quests", "players", "reviews", "proofs"] as const;
      const show = (t: (typeof order)[number]) => (rows: RawRow[]) => setRaw((cur) => ({ ...cur, [t]: [...rows] }));
      // Everything we already have (this browser's cache or the site's snapshot) shows at once.
      const [live] = await Promise.all([existingTables([...order]), ...order.map((t) => primeTable(t, show(t)))]);
      for (const t of order) {
        if (!live.has(t)) continue;
        await loadTable(t, show(t));
      }
      setError(null);
      setSynced(true);
    } catch (err) {
      setError(friendly(err));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), 60_000);
    return () => clearInterval(id);
  }, [refresh]);

  const value = useMemo<Data>(() => {
    const allQuests = uniqueQuests(keep(raw.quests, toQuest));
    const quests = allQuests.filter((q) => !isDaily(q));
    const dailies = dailyByDay(allQuests);
    const proofs = keep(raw.proofs, toProof);
    const players = latestPlayers(keep(raw.players, toPlayer));
    const reviews = keep(raw.reviews, toReview);
    const ledger = tally(allQuests, proofs, reviews, (w) => players.get(w)?.team ?? "");
    const nameOf = (w: string) => players.get(w)?.name || `${w.slice(0, 4)}…${w.slice(-4)}`;
    return { quests, allQuests, dailies, proofs, players, reviews, ledger, loading, synced, error, refresh, nameOf };
  }, [raw, loading, synced, error, refresh]);

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData(): Data {
  const c = useContext(DataCtx);
  if (!c) throw new Error("useData outside DataProvider");
  return c;
}
