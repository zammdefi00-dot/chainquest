import { GoogleMark } from "../wallet/google";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { saveProfile } from "../chain/actions";
import { useData } from "../chain/data";
import { streakOf } from "../chain/daily";
import { explorerAddr, friendly, short } from "../chain/net";
import { ACHIEVEMENTS, levelOf } from "../chain/score";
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
  const [showAll, setShowAll] = useState(false);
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
  const earned = me?.achievements.length ?? 0;
  const streak = streakOf(w.address, dailies, ledger).current;
  const badges = showAll ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => me?.achievements.includes(a.id));

  return (
    <main className="page mp">
      <section className="mp-head">
        <div className="level-ring" style={{ ["--p" as string]: `${(lv.into / lv.span) * 100}%` }}>
          <Crest n={crest} size={72} />
          <span className="lvl">{lv.level}</span>
        </div>
        <div className="mp-name">
          <h1>{profile?.name || short(w.address)}</h1>
          <div className="mp-meta">
            <span>Level {lv.level}</span>
            {profile?.team ? (
              <span>
                <I.users /> {profile.team}
              </span>
            ) : null}
            <button className="link" onClick={() => setEditing(true)}>
              Edit
            </button>
          </div>
          <div className="mp-bar" title={`${fmt(lv.span - lv.into)} XP to level ${lv.level + 1}`}>
            <i style={{ width: `${(lv.into / lv.span) * 100}%` }} />
          </div>
          <span className="faint" style={{ fontSize: 12.5 }}>
            {fmt(lv.span - lv.into)} XP to level {lv.level + 1}
          </span>
        </div>
      </section>

      <section className="mp-stats">
        <Stat n={xp} label="XP" gold />
        <Stat n={me?.finished.length ?? 0} label="Quests" />
        <Stat n={streak} label="Day streak" />
        <Stat n={earned} label="Badges" />
      </section>

      <section className="mp-sec">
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
          <div className="quest-grid" style={{ marginTop: 14 }}>
            {lists[tab].map((q) => (
              <QuestCard key={q.id} q={q} />
            ))}
          </div>
        ) : (
          <div className="faint mp-none">
            {tab === "progress" ? (
              <>Nothing in progress. <Link className="link" to="/quests">Find a quest</Link></>
            ) : tab === "done" ? (
              <>Nothing finished yet. <Link className="link" to="/">Try today's riddle</Link></>
            ) : (
              <><Link className="link" to="/create">Forge your first quest</Link> for your community.</>
            )}
          </div>
        )}
      </section>

      <section className="mp-sec">
        <div className="qp-h">
          <h3>Badges</h3>
          <button className="link" style={{ fontSize: 13 }} onClick={() => setShowAll((v) => !v)}>
            {showAll ? "Show earned" : `See all ${ACHIEVEMENTS.length}`}
          </button>
        </div>
        {badges.length ? (
          <div className="badge-wall mp-badges">
            {badges.map((a) => {
              const has = me?.achievements.includes(a.id);
              return (
                <div key={a.id} className={`badge ${has ? "" : "off"}`} title={a.blurb}>
                  <Badge id={a.id} rarity={a.rarity} earned={has} />
                  <b>{a.name}</b>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="faint" style={{ fontSize: 14 }}>No badges yet. Finish your first quest to earn one.</div>
        )}
      </section>

      <div className="mp-wallet faint">
        <span className="mono">{short(w.address)}</span>
        <Copy text={w.address} label="Copy" />
        <span>{w.balance != null ? `${w.balance.toFixed(3)} SOL` : "…"}</span>
        <a className="link" href={explorerAddr(w.address)} target="_blank" rel="noreferrer">
          Explorer
        </a>
        <button className="link" onClick={() => w.disconnect()}>
          Sign out
        </button>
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
