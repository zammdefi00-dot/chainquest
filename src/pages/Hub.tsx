import { Link } from "react-router-dom";
import { useData } from "../chain/data";
import { ACHIEVEMENTS, levelOf } from "../chain/score";
import { useWallet } from "../wallet/wallet";
import { Badge, ChestReal, Crest, Emblem } from "../ui/art";
import { I } from "../ui/icons";
import { DailyCard } from "../ui/Daily";
import { Copy, Empty, Progress, QuestCard, fmt, timeLeft } from "../ui/kit";

/** The ChainQuest token on Solana mainnet. */
const TOKEN = { ca: "DLQhStV95umDfWV9byJw4wAzQPzR8VD4fbq7MhDLpump", ticker: "$IQE" };

export function Hub() {
  const { quests, ledger, players, proofs, synced, nameOf } = useData();
  const w = useWallet();
  const me = w.address ? ledger.players.get(w.address) : undefined;
  const profile = w.address ? players.get(w.address) : undefined;
  const lv = levelOf(me?.xp ?? 0);
  const open = quests.filter((q) => !timeLeft(q).over);
  const featured = [...open].sort((a, b) => (ledger.quests.get(b.id)?.players ?? 0) - (ledger.quests.get(a.id)?.players ?? 0) || b.created - a.created).slice(0, 6);
  const arenas = open.filter((q) => q.arena);
  const teams = [...ledger.teams.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const finishes = [...ledger.quests.values()].reduce((n, s) => n + s.finishers.length, 0);
  const next = ACHIEVEMENTS.find((a) => !me?.achievements.includes(a.id));

  return (
    <main className="page">
      {/* hero */}
      <section className="hero">
        <div className="grid" style={{ gridTemplateColumns: "minmax(0,1.25fr) minmax(0,1fr)", alignItems: "center" }} data-hero>
          <div style={{ padding: "clamp(12px, 3vw, 40px) 0" }} className="stack lg">
            <span className="eyebrow">Season I · The First Chains</span>
            <h1 className="hero-title" aria-label="Create quests. Complete missions. Leave a record.">
              {[
                ["Create", "quests."],
                ["Complete", "missions."],
                ["Leave a", "record."],
              ].map((words, line) => (
                <span key={line} className={`pop-line ${line === 1 ? "em" : ""}`} aria-hidden>
                  {words.map((w, k) => (
                    <span key={k} style={{ ["--i" as string]: line * 2 + k }}>
                      {w}&nbsp;
                    </span>
                  ))}
                </span>
              ))}
            </h1>
            <p className="muted rise-in hero-lede" style={{ ["--d" as string]: "1.05s" }}>
              Anyone can forge a quest: riddles, hidden QR checkpoints, places to reach, photos to prove. Players earn XP, achievements and a spot on the
              leaderboard, and every completion is written to Solana for good.
            </p>
            <div className="row wrap rise-in" style={{ ["--d" as string]: "1.25s" }}>
              <Link to="/quests" className="btn primary lg">
                <I.compass /> Find a quest
              </Link>
              <Link to="/create" className="btn gold lg">
                <I.plus /> Forge a quest
              </Link>
            </div>
            <div className="ca-box rise-in" style={{ ["--d" as string]: "1.35s" }}>
              <span className="ca-tag">{TOKEN.ticker} CA</span>
              <code className="ca-addr" title={TOKEN.ca}>
                {TOKEN.ca}
              </code>
              <div className="ca-actions">
                <Copy text={TOKEN.ca} />
                <a className="btn sm gold" href={`https://pump.fun/coin/${TOKEN.ca}`} target="_blank" rel="noreferrer">
                  Pump.fun <I.out />
                </a>
              </div>
            </div>
            <div className="hero-stats rise-in" style={{ ["--d" as string]: "1.45s" }}>
              <Stat n={quests.length} label="Quests" />
              <Stat n={ledger.players.size} label="Adventurers" />
              <Stat n={proofs.length} label="Proofs on-chain" />
              <Stat n={finishes} label="Quests finished" />
            </div>
          </div>
          <div className="hero-art">
            <div className="chest-stage">
              <ChestReal className="hero-chest" />
            </div>
          </div>
        </div>
      </section>

      <div style={{ marginTop: 28 }}>
        <DailyCard />
      </div>

      {/* player strip */}
      {w.address ? (
        <section className="panel" style={{ marginTop: 28 }}>
          <div className="row wrap" style={{ gap: 20 }}>
            <Crest n={profile?.crest ?? 0} size={64} level={lv.level} />
            <div className="stack" style={{ flex: "1 1 260px", gap: 6 }}>
              <div className="row between">
                <b style={{ fontSize: 17 }}>{profile?.name || nameOf(w.address)}</b>
                <span className="xp">
                  <I.gem /> {fmt(me?.xp ?? 0)} XP
                </span>
              </div>
              <Progress value={lv.into} max={lv.span} lg />
              <div className="faint" style={{ fontSize: 13 }}>
                Level {lv.level} · {fmt(lv.span - lv.into)} XP to level {lv.level + 1}
                {profile?.team ? ` · Team ${profile.team}` : ""}
              </div>
            </div>
            {next ? (
              <div className="row" style={{ gap: 12, flex: "0 1 300px" }}>
                <div className="badge off" style={{ width: 56 }}>
                  <Badge id={next.id} rarity={next.rarity} earned={false} />
                </div>
                <div style={{ fontSize: 13 }}>
                  <div className="eyebrow" style={{ fontSize: 10 }}>
                    Next achievement
                  </div>
                  <b>{next.name}</b>
                  <div className="muted">{next.blurb}</div>
                </div>
              </div>
            ) : null}
            {!profile ? (
              <Link to="/me" className="btn sm">
                Set your name and team
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* featured */}
      <section style={{ marginTop: 48 }}>
        <div className="row between" style={{ marginBottom: 14 }}>
          <div>
            <span className="eyebrow">The quest board</span>
            <h2 style={{ marginTop: 6 }}>Open adventures</h2>
          </div>
          <Link to="/quests" className="btn sm ghost">
            See all <I.out />
          </Link>
        </div>
        {featured.length ? (
          <div className="grid cols-3">
            {featured.map((q) => (
              <QuestCard key={q.id} q={q} />
            ))}
          </div>
        ) : (
          <div className="panel">
            {synced ? (
              <Empty title="No quests yet">
                Be the first. <Link className="link" to="/create">Forge a quest</Link> and it appears here for everyone.
              </Empty>
            ) : (
              <Empty title="Reading the chain…">Quests load straight from Solana. The first visit takes a few seconds.</Empty>
            )}
          </div>
        )}
      </section>

      {/* arena */}
      <section className="grid cols-2" style={{ marginTop: 48 }}>
        <div className="panel glow">
          <span className="eyebrow">Community vs Community</span>
          <h2 style={{ marginTop: 6 }}>The Arena</h2>
          <p className="muted">
            Communities host time-boxed quests and their members compete as a team. Every XP a member earns in an arena quest counts for their banner. Join a
            team on your profile.
          </p>
          {teams.length ? (
            <div className="stack" style={{ marginTop: 14 }}>
              {teams.map(([team, xp], i) => (
                <div key={team} className="stack" style={{ gap: 5 }}>
                  <div className="row between" style={{ fontSize: 14 }}>
                    <b>
                      <span className={`rank r${i + 1}`} style={{ display: "inline-block", width: 26 }}>
                        {i + 1}
                      </span>
                      {team}
                    </b>
                    <span className="xp">{fmt(xp)}</span>
                  </div>
                  <Progress value={xp} max={teams[0][1]} tone={i === 0 ? "gold" : undefined} />
                </div>
              ))}
            </div>
          ) : (
            <div className="faint" style={{ marginTop: 10 }}>No team has scored yet. The first banner on the board takes the lead.</div>
          )}
          <div className="row wrap" style={{ marginTop: 18 }}>
            <Link to="/board" className="btn sm">
              <I.trophy /> Full standings
            </Link>
            <Link to="/create" className="btn sm ghost">
              Host an arena quest
            </Link>
          </div>
        </div>
        <div className="panel">
          <span className="eyebrow">Live arenas</span>
          <h2 style={{ marginTop: 6 }}>{arenas.length ? `${arenas.length} running` : "None running"}</h2>
          <div className="stack" style={{ marginTop: 14 }}>
            {arenas.slice(0, 4).map((q) => (
              <Link key={q.id} to={`/q/${q.id}`} className="row between" style={{ padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 8, background: "var(--panel)" }}>
                <span className="stack" style={{ gap: 2 }}>
                  <b>{q.title}</b>
                  <span className="faint" style={{ fontSize: 13 }}>
                    Hosted by {q.host || nameOf(q.creator)} · {ledger.quests.get(q.id)?.players ?? 0} playing
                  </span>
                </span>
                <span className="chip live">{timeLeft(q).label}</span>
              </Link>
            ))}
            {!arenas.length ? <div className="faint">Create a quest, tick “Arena”, set an end date, and invite your community.</div> : null}
          </div>
        </div>
      </section>

      {/* how */}
      <section style={{ marginTop: 64 }}>
        <div style={{ textAlign: "center" }}>
          <span className="eyebrow">How it works</span>
          <h2 style={{ marginTop: 8 }}>From clue to chain</h2>
          <p className="muted" style={{ margin: "8px auto 0", maxWidth: 520 }}>
            Four steps, no server in between.
          </p>
        </div>
        <ol className="how">
          {HOW.map((h, i) => (
            <li key={h.kind} className="how-step" style={{ ["--i" as string]: i }}>
              <div className="how-medal">
                <Emblem kind={h.kind} />
                <span className="how-num">{i + 1}</span>
              </div>
              <h3>{h.title}</h3>
              <p>{h.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel" style={{ marginTop: 56, marginBottom: 10 }}>
        <div className="row wrap between" style={{ gap: 16 }}>
          <div style={{ maxWidth: 760 }}>
            <span className="eyebrow">Under the hood</span>
            <h3 style={{ marginTop: 8 }}>No server. No database bill.</h3>
            <p className="muted" style={{ marginBottom: 0 }}>
              Quests, proofs, profiles and reviews live in on-chain tables on Solana through the IQ Labs SDK. Each clue after a riddle is encrypted with that
              riddle's answer, so only players who solved it can read on.
            </p>
          </div>
          <a className="btn sm ghost" href="https://iqlabs.dev" target="_blank" rel="noreferrer">
            IQ Labs SDK <I.out />
          </a>
        </div>
      </section>
    </main>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div>
      <b>{fmt(n)}</b>
      <span>{label}</span>
    </div>
  );
}

const HOW = [
  { kind: "forge", title: "Forge", text: "Write riddles, hide QR codes, pin places, ask for photos." },
  { kind: "discover", title: "Discover", text: "Find quests on the map near you or online." },
  { kind: "prove", title: "Prove", text: "Answers are checked by cryptography. They never touch the chain." },
  { kind: "rise", title: "Rise", text: "Earn XP, badges and team glory, recorded on Solana." },
] as const;
