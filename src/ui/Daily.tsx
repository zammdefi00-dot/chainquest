// The Daily Riddle card: today's riddle, the countdown to the next one, the fastest solvers and
// the longest streaks.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useData } from "../chain/data";
import { DAY, dayLabel, dayOf, fastest, solveTime, streakOf, topStreaks } from "../chain/daily";
import { useWallet } from "../wallet/wallet";
import { Crest } from "./art";
import { I } from "./icons";

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
};

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function DailyCard() {
  const { dailies, proofs, ledger, players, nameOf } = useData();
  const w = useWallet();
  const now = useNow();
  const today = dayOf(now);
  const q = dailies.get(today);
  const nextUnlock = (today + 1) * DAY;
  if (!q && !dailies.has(today + 1)) return null;

  const fast = q ? fastest(q, proofs, ledger) : [];
  const streaks = topStreaks(dailies, ledger, now).slice(0, 5);
  const mine = w.address ? streakOf(w.address, dailies, ledger, now) : null;
  const myTime = w.address ? fast.find((f) => f.wallet === w.address) : undefined;

  return (
    <section className="daily panel">
      <div className="daily-main">
        <div className="stack" style={{ gap: 10 }}>
          <span className="eyebrow"><I.flame className="ico-flame" /> Daily Riddle{q ? ` · ${dayLabel(today)}` : ""}</span>
          <h2 style={{ margin: 0 }}>{q ? (myTime ? "Solved. See you tomorrow." : "Today's riddle is live") : "The first riddle is coming"}</h2>
          <p className="muted" style={{ margin: 0 }}>
            One riddle for everyone, every day. Solve it before midnight UTC to keep your streak alive. Every solve is written to Solana.
          </p>
          <div className="row wrap" style={{ gap: 12, marginTop: 4 }}>
            {q && !myTime ? (
              <Link to={`/q/${q.id}`} className="btn primary lg">
                <I.key /> Solve today's riddle
              </Link>
            ) : null}
            {myTime ? <span className="chip ok"><I.check /> Solved in {solveTime(myTime.ms)}</span> : null}
            <div className="daily-clock">
              <span className="faint">{q ? "Next riddle in" : "Unlocks in"}</span>
              <b>{clock(nextUnlock - now)}</b>
            </div>
          </div>
        </div>
        <div className="daily-streak">
          <I.flame className={`flame-big ${mine?.current ? "lit" : ""}`} />
          <b>{mine?.current ?? 0}</b>
          <span className="faint">{mine ? `day streak${mine.best > mine.current ? ` · best ${mine.best}` : ""}` : "Connect to start a streak"}</span>
          {mine && q && !mine.today && mine.current > 0 ? <span className="chip warn">Solve today to keep it</span> : null}
        </div>
      </div>

      <div className="daily-lists">
        <div>
          <div className="faint daily-h">Fastest today</div>
          {fast.length ? (
            fast.slice(0, 5).map((f, i) => (
              <div key={f.wallet} className="who">
                <span className={`rank r${i + 1}`} style={{ width: 22 }}>
                  {i + 1}
                </span>
                <Crest n={players.get(f.wallet)?.crest ?? 0} size={26} />
                <span className="n">{nameOf(f.wallet)}</span>
                <span className="faint" style={{ marginLeft: "auto", fontSize: 13 }}>
                  {solveTime(f.ms)}
                </span>
              </div>
            ))
          ) : (
            <div className="faint" style={{ fontSize: 14 }}>{q ? "Nobody yet. The fastest spot is open." : "Opens at 00:00 UTC."}</div>
          )}
          {fast.length > 5 ? <div className="faint" style={{ fontSize: 13, marginTop: 6 }}>+{fast.length - 5} more solved today</div> : null}
        </div>
        <div>
          <div className="faint daily-h">Longest streaks</div>
          {streaks.length ? (
            streaks.map((s, i) => (
              <div key={s.wallet} className="who">
                <span className={`rank r${i + 1}`} style={{ width: 22 }}>
                  {i + 1}
                </span>
                <Crest n={players.get(s.wallet)?.crest ?? 0} size={26} />
                <span className="n">{nameOf(s.wallet)}</span>
                <span style={{ marginLeft: "auto", fontSize: 13 }}><I.flame className="ico-flame" /> {s.streak.current}</span>
              </div>
            ))
          ) : (
            <div className="faint" style={{ fontSize: 14 }}>No streaks yet. Start one today.</div>
          )}
        </div>
      </div>
    </section>
  );
}
