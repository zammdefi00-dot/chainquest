import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useData } from "../chain/data";
import { DailyCard } from "../ui/Daily";
import { RARITIES, type Rarity } from "../chain/types";
import { RARITY_COLOR } from "../ui/art";
import { I } from "../ui/icons";
import { Empty, QuestCard, Spinner, cap, timeLeft } from "../ui/kit";
import { QuestMap } from "../ui/QuestMap";

type Tab = "all" | "field" | "online" | "arena" | "ended";
const TABS: { id: Tab; label: string; icon: (p: React.SVGProps<SVGSVGElement>) => React.ReactElement }[] = [
  { id: "all", label: "All quests", icon: I.compass },
  { id: "field", label: "In the field", icon: I.pin },
  { id: "online", label: "Online", icon: I.globe },
  { id: "arena", label: "Arena", icon: I.swords },
  { id: "ended", label: "Ended", icon: I.clock },
];

export function Quests() {
  const { quests, ledger, synced, loading } = useData();
  const [text, setText] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [rarity, setRarity] = useState<Rarity | "all">("all");
  const [sort, setSort] = useState<"new" | "popular" | "xp">("new");
  const [showMap, setShowMap] = useState(true);

  const counts = useMemo(() => {
    const open = quests.filter((q) => !timeLeft(q).over);
    return {
      all: open.length,
      field: open.filter((q) => q.mode === "field").length,
      online: open.filter((q) => q.mode === "online").length,
      arena: open.filter((q) => q.arena).length,
      ended: quests.length - open.length,
    } as Record<Tab, number>;
  }, [quests]);

  const list = useMemo(() => {
    const t = text.trim().toLowerCase();
    const pop = (id: string) => ledger.quests.get(id)?.players ?? 0;
    return quests
      .filter((q) => {
        const over = timeLeft(q).over;
        if (tab === "ended" ? !over : over) return false;
        if (tab === "field" && q.mode !== "field") return false;
        if (tab === "online" && q.mode !== "online") return false;
        if (tab === "arena" && !q.arena) return false;
        if (rarity !== "all" && q.rarity !== rarity) return false;
        if (t && !`${q.title} ${q.blurb} ${q.place} ${q.host}`.toLowerCase().includes(t)) return false;
        return true;
      })
      .sort((a, b) => (sort === "new" ? b.created - a.created : sort === "xp" ? b.xp - a.xp : pop(b.id) - pop(a.id)));
  }, [quests, ledger, text, tab, rarity, sort]);

  const mapped = list.filter((q) => q.mode === "field" && q.lat != null);
  const players = [...ledger.quests.values()].reduce((n, s) => n + s.players, 0);

  return (
    <main className="page">
      <header className="board-head">
        <div>
          <span className="eyebrow">Discover</span>
          <h1 className="page-title">The quest board</h1>
          <div className="board-stats">
            <span>
              <b>{counts.all}</b> open
            </span>
            <span>
              <b>{counts.arena}</b> arena
            </span>
            <span>
              <b>{players}</b> adventurers playing
            </span>
          </div>
        </div>
        <Link to="/create" className="btn gold">
          <I.plus /> Forge a quest
        </Link>
      </header>

      <div style={{ marginBottom: 22 }}>
        <DailyCard />
      </div>

      <div className="toolbar">
        <label className="search">
          <I.search />
          <input placeholder="Search quests, places or hosts" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search quests" />
          {text ? (
            <button onClick={() => setText("")} aria-label="Clear search">
              <I.x />
            </button>
          ) : null}
        </label>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>
              <t.icon /> {t.label} <span className="count">{counts[t.id]}</span>
            </button>
          ))}
        </div>
        <div className="toolbar-row">
          <div className="rarity-dots" aria-label="Rarity">
            <button className={rarity === "all" ? "on" : ""} onClick={() => setRarity("all")}>
              Any rarity
            </button>
            {RARITIES.map((r) => (
              <button key={r} className={rarity === r ? "on" : ""} onClick={() => setRarity(rarity === r ? "all" : r)} style={{ ["--rc" as string]: RARITY_COLOR[r] }}>
                <i /> {cap(r)}
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 8 }}>
            {mapped.length ? (
              <button className={`btn sm ${showMap ? "" : "ghost"}`} onClick={() => setShowMap(!showMap)}>
                <I.map /> {showMap ? "Hide map" : "Show map"}
              </button>
            ) : null}
            <select className="input sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
              <option value="new">Newest</option>
              <option value="popular">Most players</option>
              <option value="xp">Most XP</option>
            </select>
          </div>
        </div>
      </div>

      {showMap && mapped.length && tab !== "online" ? (
        <div style={{ marginBottom: 22 }}>
          <QuestMap quests={mapped} height={360} />
        </div>
      ) : null}

      {list.length ? (
        <div className="quest-grid">
          {list.map((q) => (
            <QuestCard key={q.id} q={q} />
          ))}
        </div>
      ) : (
        <div className="panel">
          {!synced && loading ? (
            <Empty title="Reading quests from Solana…">
              <Spinner />
            </Empty>
          ) : (
            <Empty title={quests.length ? "Nothing matches" : "No quests yet"}>
              {quests.length ? "Try another tab or clear the search. " : "Be the first to forge one. "}
              <Link className="link" to="/create">
                Forge a quest
              </Link>
            </Empty>
          )}
        </div>
      )}
    </main>
  );
}
