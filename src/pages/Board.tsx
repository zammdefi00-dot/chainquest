import { useState } from "react";
import { useData } from "../chain/data";
import { levelOf, ranked } from "../chain/score";
import { useWallet } from "../wallet/wallet";
import { Crest } from "../ui/art";
import { I } from "../ui/icons";
import { Empty, Progress, fmt } from "../ui/kit";
import { SAMPLE_BOARD, SAMPLE_CREATORS, SAMPLE_PLAYERS, SAMPLE_TEAMS } from "../chain/sample";

type PRow = { key: string; name: string; crest: number; xp: number; steps: number; quests: number; badges: number; team: string; me: boolean };
type CRow = { key: string; name: string; crest: number; made: number; playing: number; finishes: number; me: boolean };

type Tab = "players" | "teams" | "creators";

export function Board() {
  const { ledger, players, quests, nameOf } = useData();
  const w = useWallet();
  const [tab, setTab] = useState<Tab>("players");
  const list = ranked(ledger).filter((s) => s.xp > 0);
  const teams = [...ledger.teams.entries()].sort((a, b) => b[1] - a[1]);
  const teamSize = (t: string) => [...players.values()].filter((p) => p.team === t).length;
  const creators = [...new Set(quests.map((q) => q.creator))]
    .map((c) => {
      const made = quests.filter((q) => q.creator === c);
      const finishes = made.reduce((n, q) => n + (ledger.quests.get(q.id)?.finishers.length ?? 0), 0);
      const playing = made.reduce((n, q) => n + (ledger.quests.get(q.id)?.players ?? 0), 0);
      return { c, made: made.length, finishes, playing };
    })
    .sort((a, b) => b.finishes - a.finishes || b.playing - a.playing);

  const realP: PRow[] = list.slice(0, 200).map((s) => ({ key: s.wallet, name: nameOf(s.wallet), crest: players.get(s.wallet)?.crest ?? 0, xp: s.xp, steps: s.steps, quests: s.finished.length, badges: s.achievements.length, team: players.get(s.wallet)?.team || "", me: s.wallet === w.address }));
  const realT = teams.map(([t, xp]) => ({ name: t, xp, members: teamSize(t) }));
  const realC: CRow[] = creators.map((c) => ({ key: c.c, name: nameOf(c.c), crest: players.get(c.c)?.crest ?? 0, made: c.made, playing: c.playing, finishes: c.finishes, me: c.c === w.address }));
  // Sample rows fill a tab only while it has no real entries.
  // While SAMPLE_BOARD is on, sample rows are mixed in with the real ones.
  const pRows: PRow[] = SAMPLE_BOARD ? [...realP, ...SAMPLE_PLAYERS.map((x) => ({ ...x, key: "s:" + x.name, me: false }))].sort((a, b) => b.xp - a.xp) : realP;
  const tRows = SAMPLE_BOARD ? [...realT, ...SAMPLE_TEAMS.filter((t) => !realT.some((r) => r.name === t.name))].sort((a, b) => b.xp - a.xp) : realT;
  const cRows: CRow[] = SAMPLE_BOARD ? [...realC, ...SAMPLE_CREATORS.map((x) => ({ ...x, key: "s:" + x.name, me: false }))].sort((a, b) => b.finishes - a.finishes || b.playing - a.playing) : realC;

  return (
    <main className="page">
      <span className="eyebrow">Season I</span>
      <h1 style={{ fontSize: "clamp(26px,3vw,38px)", marginTop: 6, marginBottom: 18 }}>Leaderboard</h1>
      <div className="row wrap" style={{ marginBottom: 16, gap: 12 }}>
      <div className="seg">
        <button className={tab === "players" ? "on" : ""} onClick={() => setTab("players")}>
          Adventurers
        </button>
        <button className={tab === "teams" ? "on" : ""} onClick={() => setTab("teams")}>
          Teams
        </button>
        <button className={tab === "creators" ? "on" : ""} onClick={() => setTab("creators")}>
          Creators
        </button>
      </div>
      </div>

      {tab === "players" ? (
        pRows.length ? (
          <table className="board">
            <thead>
              <tr>
                <th>#</th>
                <th>Adventurer</th>
                <th className="hide-xs">Team</th>
                <th className="hide-xs">Quests</th>
                <th style={{ textAlign: "right" }}>XP</th>
              </tr>
            </thead>
            <tbody>
              {pRows.map((s, i) => {
                return (
                  <tr key={s.key} className={s.me ? "me" : ""}>
                    <td className={`rank r${i + 1}`}>{i + 1}</td>
                    <td>
                      <div className="who">
                        <Crest n={s.crest} size={36} level={levelOf(s.xp).level} />
                        <div style={{ minWidth: 0 }}>
                          <div className="n">{s.name}</div>
                          <div className="faint" style={{ fontSize: 12 }}>
                            {s.steps} steps · {s.badges} badges
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="hide-xs muted">{s.team || "-"}</td>
                    <td className="hide-xs">{s.quests}</td>
                    <td style={{ textAlign: "right" }}>
                      <span className="xp">{fmt(s.xp)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="panel">
            <Empty title="The board is empty">Finish a quest step and your name goes up here.</Empty>
          </div>
        )
      ) : null}

      {tab === "teams" ? (
        tRows.length ? (
          <div className="stack">
            {tRows.map(({ name: t, xp, members }, i) => (
              <div key={t} className={`panel ${i === 0 ? "ornate" : ""}`} style={{ padding: 16 }}>
                <div className="row between">
                  <div className="row">
                    <span className={`rank r${i + 1}`}>{i + 1}</span>
                    <div>
                      <b style={{ fontSize: 16 }}>{t}</b>
                      <div className="faint" style={{ fontSize: 13 }}>
                        <I.users style={{ width: 13, verticalAlign: -2 }} /> {members} members
                      </div>
                    </div>
                  </div>
                  <span className="xp" style={{ fontSize: 18 }}>
                    {fmt(xp)} XP
                  </span>
                </div>
                <div style={{ marginTop: 10 }}>
                  <Progress value={xp} max={tRows[0].xp} tone={i === 0 ? "gold" : undefined} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="panel">
            <Empty title="No team has scored yet">Join a team on your profile, then play an arena quest. Your XP there counts for your banner.</Empty>
          </div>
        )
      ) : null}

      {tab === "creators" ? (
        cRows.length ? (
          <table className="board">
            <thead>
              <tr>
                <th>#</th>
                <th>Creator</th>
                <th className="hide-xs">Quests</th>
                <th className="hide-xs">Players</th>
                <th style={{ textAlign: "right" }}>Finishes</th>
              </tr>
            </thead>
            <tbody>
              {cRows.map((c, i) => (
                <tr key={c.key} className={c.me ? "me" : ""}>
                  <td className={`rank r${i + 1}`}>{i + 1}</td>
                  <td>
                    <div className="who">
                      <Crest n={c.crest} size={36} />
                      <span className="n">{c.name}</span>
                    </div>
                  </td>
                  <td className="hide-xs">{c.made}</td>
                  <td className="hide-xs">{c.playing}</td>
                  <td style={{ textAlign: "right" }}>
                    <b>{fmt(c.finishes)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="panel">
            <Empty title="No creators yet" />
          </div>
        )
      ) : null}
    </main>
  );
}
