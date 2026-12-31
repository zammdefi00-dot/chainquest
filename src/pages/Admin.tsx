import { useEffect, useMemo, useState } from "react";
import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { useData } from "../chain/data";
import { DAILY_AUTHORITY } from "../chain/daily";
import { connection, explorerAddr, explorerTx, short } from "../chain/net";
import { I } from "../ui/icons";
import { Spinner, ago, fmt } from "../ui/kit";

const DAY = 86_400_000;
const FAUCET = "DGmd7H2BTEwVJALPVpJZAvkTXkqfnvYqFEMtwyUZGEuF";
// Wallets the team runs: shown apart so player numbers stay honest.
const TEAM = new Set([
  "Ag1FGuxbd4DPkWYG9Dk8qjWdUySSBK745L9KmSB36JSq",
  DAILY_AUTHORITY,
  FAUCET,
  "9uH4UUvyi692irKxa8WJa8ZwZwiy9aMvz8seFbH5B9Ky",
  "GCQQ74h5sQWtbeRgFJJqV4UqfkWLnzTBo9CQKMXRxgxt",
  "EQUmoTc3DADhpsaFFvC3CaexZVwj5HyegAcvP81skGpB",
]);
const KEY = "cq:admin";

type Ins = { kind: "Quest" | "Answer" | "Profile" | "Review"; wallet: string; at: number; tx?: string };

export function Admin() {
  const [ok, setOk] = useState(() => sessionStorage.getItem(KEY) === "1");
  return ok ? <Dashboard onLock={() => (sessionStorage.removeItem(KEY), setOk(false))} /> : <Gate onOk={() => (sessionStorage.setItem(KEY, "1"), setOk(true))} />;
}

function Gate({ onOk }: { onOk: () => void }) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; reason?: string };
      if (j.ok) onOk();
      else setErr(j.reason === "wrong password" ? "Wrong password." : j.reason || "Couldn't check the password.");
    } catch {
      setErr("Couldn't reach the server.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="page">
      <form className="panel ad-gate" onSubmit={(e) => (e.preventDefault(), go())}>
        <I.lock style={{ width: 26, height: 26, color: "var(--gold)" }} />
        <h2>Admin</h2>
        <input className="input" type="password" autoFocus placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {err ? <span className="chip bad">{err}</span> : null}
        <button className="btn primary block" disabled={busy || !pw}>
          {busy ? <Spinner /> : <I.key />} Enter
        </button>
      </form>
    </main>
  );
}

function Dashboard({ onLock }: { onLock: () => void }) {
  const { allQuests, proofs, players, reviews, synced, nameOf, refresh } = useData();
  const [bal, setBal] = useState<Record<string, number | null>>({});
  const [hideTeam, setHideTeam] = useState(true);

  useEffect(() => {
    for (const a of [FAUCET, DAILY_AUTHORITY])
      connection
        .getBalance(new PublicKey(a))
        .then((l) => setBal((b) => ({ ...b, [a]: l / LAMPORTS_PER_SOL })))
        .catch(() => setBal((b) => ({ ...b, [a]: null })));
  }, []);

  const s = useMemo(() => {
    const all: Ins[] = [
      ...allQuests.map((q) => ({ kind: "Quest" as const, wallet: q.creator, at: q.created, tx: q.tx })),
      ...proofs.map((p) => ({ kind: "Answer" as const, wallet: p.player, at: p.at, tx: p.tx })),
      ...[...players.values()].map((p) => ({ kind: "Profile" as const, wallet: p.wallet, at: p.at })),
      ...reviews.map((r) => ({ kind: "Review" as const, wallet: r.payer ?? "", at: r.at })),
    ].sort((a, b) => b.at - a.at);
    const ins = hideTeam ? all.filter((x) => !TEAM.has(x.wallet)) : all;
    // A user is any wallet that inscribed something; first seen = its first inscription.
    const first = new Map<string, number>();
    for (const x of ins) if (x.wallet && (!first.has(x.wallet) || x.at < first.get(x.wallet)!)) first.set(x.wallet, x.at);
    const answered = new Set(proofs.filter((p) => !hideTeam || !TEAM.has(p.player)).map((p) => p.player));
    const today = Math.floor(Date.now() / DAY);
    const days = Array.from({ length: 14 }, (_, i) => today - 13 + i);
    const perDay = (ts: number[]) => days.map((d) => ts.filter((t) => Math.floor(t / DAY) === d).length);
    const byWallet = new Map<string, number>();
    for (const x of all) if (x.wallet) byWallet.set(x.wallet, (byWallet.get(x.wallet) ?? 0) + 1);
    const teamIns = all.filter((x) => TEAM.has(x.wallet)).length;
    return {
      users: first.size,
      answered: answered.size,
      newToday: [...first.values()].filter((t) => Math.floor(t / DAY) === today).length,
      ins: ins.length,
      insToday: ins.filter((x) => Math.floor(x.at / DAY) === today).length,
      kinds: (["Quest", "Answer", "Profile", "Review"] as const).map((k) => [k, ins.filter((x) => x.kind === k).length] as const),
      days,
      insDays: perDay(ins.map((x) => x.at)),
      userDays: perDay([...first.values()]),
      top: [...byWallet.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
      teamShare: all.length ? Math.round((teamIns / all.length) * 100) : 0,
      recent: ins.slice(0, 15),
    };
  }, [allQuests, proofs, players, reviews, hideTeam]);

  return (
    <main className="page ad">
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <span className="eyebrow">Admin</span>
          <h1 className="page-title">ChainQuest stats</h1>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <label className="ad-toggle">
            <input type="checkbox" checked={hideTeam} onChange={(e) => setHideTeam(e.target.checked)} /> Hide team wallets
          </label>
          <button className="btn sm" onClick={() => refresh()}>
            <I.refresh /> Refresh
          </button>
          <button className="btn sm ghost" onClick={onLock}>
            <I.lock /> Lock
          </button>
        </div>
      </div>
      {!synced ? (
        <div className="faint row" style={{ marginTop: 14 }}>
          <Spinner /> Reading Solana…
        </div>
      ) : null}

      <section className="ad-stats">
        <Big n={s.users} label="Users" sub={`+${s.newToday} today`} gold />
        <Big n={s.answered} label="Players who answered" />
        <Big n={s.ins} label="Inscriptions" sub={`+${s.insToday} today`} gold />
        <Big n={s.teamShare} label="Team share" sub="% of all inscriptions" pct />
      </section>

      <section className="ad-grid">
        <div className="panel">
          <h3>Inscriptions · last 14 days</h3>
          <Bars days={s.days} vals={s.insDays} />
        </div>
        <div className="panel">
          <h3>New users · last 14 days</h3>
          <Bars days={s.days} vals={s.userDays} gold />
        </div>
      </section>

      <section className="ad-grid">
        <div className="panel">
          <h3>Inscriptions by type</h3>
          <div className="ad-list">
            {s.kinds.map(([k, n]) => (
              <div key={k}>
                <span>{k}s</span>
                <b>{fmt(n)}</b>
              </div>
            ))}
          </div>
          <h3 style={{ marginTop: 24 }}>Wallets</h3>
          <div className="ad-list">
            {[["Faucet", FAUCET], ["Daily riddles", DAILY_AUTHORITY]].map(([l, a]) => (
              <div key={a}>
                <a className="link" href={explorerAddr(a)} target="_blank" rel="noreferrer">
                  {l}
                </a>
                <b>{bal[a] === undefined ? "…" : bal[a] === null ? "?" : `${bal[a]!.toFixed(3)} SOL`}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <h3>Most active wallets</h3>
          <div className="ad-list">
            {s.top.map(([wl, n]) => (
              <div key={wl}>
                <a className="link" href={explorerAddr(wl)} target="_blank" rel="noreferrer">
                  {nameOf(wl)} {TEAM.has(wl) ? <span className="chip warn">team</span> : null}
                </a>
                <b>{fmt(n)}</b>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="panel" style={{ marginTop: 22 }}>
        <h3>Latest inscriptions</h3>
        <div className="ad-list">
          {s.recent.map((x, i) => (
            <div key={i}>
              <span>
                <b className="ad-kind">{x.kind}</b> {x.wallet ? nameOf(x.wallet) : "unknown"} <span className="faint">· {short(x.wallet)}</span>
              </span>
              <span className="faint">
                {ago(x.at)}
                {x.tx ? (
                  <>
                    {" · "}
                    <a className="link" href={explorerTx(x.tx)} target="_blank" rel="noreferrer">
                      tx
                    </a>
                  </>
                ) : null}
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function Big({ n, label, sub, gold, pct }: { n: number; label: string; sub?: string; gold?: boolean; pct?: boolean }) {
  return (
    <div className={`ad-big ${gold ? "gold" : ""}`}>
      <b>
        {fmt(n)}
        {pct ? "%" : ""}
      </b>
      <span>{label}</span>
      {sub ? <small>{sub}</small> : null}
    </div>
  );
}

function Bars({ days, vals, gold }: { days: number[]; vals: number[]; gold?: boolean }) {
  const max = Math.max(1, ...vals);
  return (
    <div className="ad-bars">
      {vals.map((v, i) => (
        <div key={days[i]} title={`${new Date(days[i] * DAY).toLocaleDateString([], { month: "short", day: "numeric" })}: ${v}`}>
          <em>{v || ""}</em>
          <i className={gold ? "g" : ""} style={{ height: `${(v / max) * 100}%` }} />
          <span>{new Date(days[i] * DAY).getUTCDate()}</span>
        </div>
      ))}
    </div>
  );
}
