import { GoogleMark } from "../wallet/google";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { saveProfile } from "../chain/actions";
import { useData } from "../chain/data";
import { streakOf } from "../chain/daily";
import { explorerAddr, friendly, short } from "../chain/net";
import { ACHIEVEMENTS, levelOf, xpForLevel } from "../chain/score";
import type { Quest } from "../chain/types";
import { useWallet } from "../wallet/wallet";
import { Badge, ChestReal, Crest } from "../ui/art";
import { I } from "../ui/icons";
import { Copy, QuestCard, Spinner, fmt, useToast } from "../ui/kit";

type Tab = "progress" | "done" | "made";

export function Me() {
  const w = useWallet();
  const { ledger, players, quests, dailies } = useData();
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<Tab>("progress");
  const me = w.address ? ledger.players.get(w.address) : undefined;
  const profile = w.address ? players.get(w.address) : undefined;

  if (!w.address) {
    return (
      <main className="page">
        <section className="me-empty">
          <ChestReal className="hub-chest" dim />
          <h2>Your adventurer awaits</h2>
          <p className="muted">Sign in with Google to start earning XP, badges and rewards. We make your Solana wallet for you.</p>
          <button className="btn primary lg" onClick={() => w.openPicker(true)}>
            <GoogleMark /> Continue with Google
          </button>
        </section>
      </main>
    );
  }

  const xp = me?.xp ?? 0;
  const lv = levelOf(xp);
  const crest = profile?.crest ?? w.address.charCodeAt(0) % 64;
  const lists: Record<Tab, Quest[]> = {
    progress: quests.filter((q) => me?.progress[q.id]?.length && !me.finished.includes(q.id)),
    done: quests.filter((q) => me?.finished.includes(q.id)),
    made: quests.filter((q) => q.creator === w.address),
  };
  // Reward path: one chest per level, the one being earned now glows.
  const first = Math.max(1, lv.level - 1);
  const path = Array.from({ length: 5 }, (_, i) => first + i);
  const earned = me?.achievements.length ?? 0;

  return (
    <main className="page">
      <section className="me-band">
        <div className="me-id">
          <div className="level-ring" style={{ ["--p" as string]: `${(lv.into / lv.span) * 100}%` }}>
            <Crest n={crest} size={96} />
            <span className="lvl">{lv.level}</span>
          </div>
          <div className="me-name">
            <span className="eyebrow">Level {lv.level} adventurer</span>
            <h1>{profile?.name || short(w.address)}</h1>
            <div className="me-meta">
              <span className="chip">{profile?.team ? <><I.users /> {profile.team}</> : "No team"}</span>
              <span className="faint">{w.kind === "guest" ? "Guest wallet" : w.walletName}</span>
            </div>
            <button className="btn sm" onClick={() => setEditing(true)}>
              <I.user /> Edit profile
            </button>
          </div>
          <div className="me-stats">
            <Stat n={xp} label="XP" gold />
            <Stat n={me?.steps ?? 0} label="Steps" />
            <Stat n={me?.finished.length ?? 0} label="Quests" />
            <Stat n={earned} label="Badges" />
            <Stat n={streakOf(w.address, dailies, ledger).current} label="🔥 Day streak" />
          </div>
        </div>

        <div className="vault">
          <ChestReal className="hub-chest" dim={xp === 0} />
          <div className="vault-xp">
            <div className="row between" style={{ fontSize: 13 }}>
              <span className="muted">Next chest: level {lv.level + 1}</span>
              <span className="xp">{fmt(lv.span - lv.into)} XP to go</span>
            </div>
            <div className="vault-bar">
              <i style={{ width: `${(lv.into / lv.span) * 100}%` }} />
            </div>
          </div>
        </div>
      </section>

      <section className="reward-path" aria-label="Reward path">
        {path.map((l) => {
          const state = l < lv.level ? "done" : l === lv.level ? "now" : "locked";
          return (
            <div key={l} className={`rp-step ${state}`}>
              <div className="rp-box">
                {state === "done" ? <I.check /> : state === "locked" ? <I.lock /> : <img src="/chest.webp" alt="" />}
              </div>
              <div className="rp-gem" />
              <b>Level {l}</b>
              <span>{fmt(xpForLevel(l))} XP</span>
            </div>
          );
        })}
      </section>

      <div className="me-grid" data-split>
        <div className="stack lg">
          <div className="tabs" role="tablist">
            {(
              [
                ["progress", "In progress"],
                ["done", "Completed"],
                ["made", "Created"],
              ] as [Tab, string][]
            ).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
                {label} <span className="count">{lists[k].length}</span>
              </button>
            ))}
          </div>
          {lists[tab].length ? (
            <div className="quest-grid">
              {lists[tab].map((q) => (
                <QuestCard key={q.id} q={q} />
              ))}
            </div>
          ) : (
            <div className="me-none">
              {tab === "progress" ? (
                <>Nothing in progress. <Link className="link" to="/quests">Find a quest</Link></>
              ) : tab === "done" ? (
                "Finish a quest and it lands here, recorded on Solana."
              ) : (
                <><Link className="link" to="/create">Forge your first quest</Link> for your community.</>
              )}
            </div>
          )}
        </div>

        <aside className="stack lg">
          <section className="panel">
            <div className="panel-head">
              <h3>Achievements</h3>
              <span className="faint" style={{ fontSize: 13 }}>
                {earned} / {ACHIEVEMENTS.length}
              </span>
            </div>
            <div className="badge-wall" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))" }}>
              {ACHIEVEMENTS.map((a) => {
                const has = me?.achievements.includes(a.id);
                return (
                  <div key={a.id} className={`badge ${has ? "" : "off"}`} title={a.blurb}>
                    <Badge id={a.id} rarity={a.rarity} earned={has} />
                    <b>{a.name}</b>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel wallet-card">
            <div className="row between">
              <div>
                <div className="faint" style={{ fontSize: 12 }}>Wallet</div>
                <span className="mono">{short(w.address)}</span>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="faint" style={{ fontSize: 12 }}>Balance</div>
                <b>{w.balance != null ? `${w.balance.toFixed(3)} SOL` : "…"}</b>
              </div>
            </div>
            <div className="row wrap" style={{ gap: 8 }}>
              <Copy text={w.address} label="Address" />
              <a className="btn sm" href="https://faucet.solana.com" target="_blank" rel="noreferrer">
                <I.drop /> Devnet SOL
              </a>
              <a className="btn sm ghost" href={explorerAddr(w.address)} target="_blank" rel="noreferrer">
                Explorer <I.out />
              </a>
              <button className="btn sm ghost" onClick={() => w.disconnect()}>
                <I.logout /> Disconnect
              </button>
            </div>
            {w.kind === "guest" ? <div className="faint" style={{ fontSize: 12.5 }}>Guest key lives only in this browser. Clearing site data loses it.</div> : null}
          </section>
        </aside>
      </div>

      {editing ? <EditProfile onClose={() => setEditing(false)} /> : null}
    </main>
  );
}

function Stat({ n, label, gold }: { n: number; label: string; gold?: boolean }) {
  return (
    <div className={`me-stat ${gold ? "gold" : ""}`}>
      <b>{fmt(n)}</b>
      <span>{label}</span>
    </div>
  );
}

function EditProfile({ onClose }: { onClose: () => void }) {
  const w = useWallet();
  const { players, refresh } = useData();
  const toast = useToast();
  const profile = w.address ? players.get(w.address) : undefined;
  const [name, setName] = useState(profile?.name ?? "");
  const [team, setTeam] = useState(profile?.team ?? "");
  const [crest, setCrest] = useState(profile?.crest ?? (w.address ? w.address.charCodeAt(0) % 64 : 0));
  const [busy, setBusy] = useState(false);
  const teams = [...new Set([...players.values()].map((p) => p.team).filter(Boolean))].slice(0, 12);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [busy, onClose]);

  const save = async () => {
    if (!w.signer) return;
    setBusy(true);
    try {
      await saveProfile(w.signer, { name, crest, team });
      toast("Profile saved on Solana.", "ok");
      refresh();
      onClose();
    } catch (err) {
      toast(friendly(err), "bad");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="panel ornate modal stack" role="dialog" aria-modal="true" aria-labelledby="ep-title">
        <div className="panel-head">
          <h3 id="ep-title">Edit profile</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <I.x />
          </button>
        </div>
        <Labeled label="Name">
          <input className="input" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} placeholder="Wanderer" autoFocus />
        </Labeled>
        <Labeled label="Team (for arena quests)">
          <input className="input" maxLength={32} value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Night Owls" list="teams" />
          <datalist id="teams">
            {teams.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Labeled>
        <Labeled label="Crest">
          <div className="crest-pick">
            {Array.from({ length: 64 }, (_, n) => (
              <button key={n} type="button" className={crest === n ? "on" : ""} onClick={() => setCrest(n)} aria-label={`Crest ${n + 1}`}>
                <Crest n={n} size={34} />
              </button>
            ))}
          </div>
        </Labeled>
        <button className="btn primary block" disabled={busy || !name.trim()} onClick={save}>
          {busy ? <Spinner /> : <I.check />} Save to Solana
        </button>
      </div>
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      {label}
      <div>{children}</div>
    </div>
  );
}
