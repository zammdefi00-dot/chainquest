import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { compressPhoto, knownAnswers, openDaily, submitPhoto, submitPlace, submitSecret, unseal } from "../chain/actions";
import { useData } from "../chain/data";
import { DAY, isDaily, solveTime, streakOf } from "../chain/daily";
import { explorerTx, friendly, short } from "../chain/net";
import { metres, normalize, opens } from "../chain/proof";
import { finishBonus, judge, stepXp } from "../chain/score";
import { STEP_LABEL, type Proof, type Quest, type Step } from "../chain/types";
import { useWallet } from "../wallet/wallet";
import { Crest, QuestArt, RARITY_COLOR } from "../ui/art";
import { I } from "../ui/icons";
import { Empty, Spinner, ago, cap, fmt, timeLeft, useToast } from "../ui/kit";
import { CreatorTools } from "./CreatorTools";
import { NotFound } from "./NotFound";

export function QuestPage() {
  const { id = "", step: scanStep } = useParams();
  const { allQuests, synced } = useData();
  const q = allQuests.find((x) => x.id === id);
  if (!q) {
    if (!synced)
      return (
        <main className="page">
          <Empty title="Finding this quest on Solana…">
            <Spinner />
          </Empty>
        </main>
      );
    return <NotFound what="quest" />;
  }
  return <QuestView q={q} scanStep={scanStep != null ? Number(scanStep) : null} />;
}

function QuestView({ q, scanStep }: { q: Quest; scanStep: number | null }) {
  const { ledger, proofs, reviews, players, nameOf, dailies, allQuests } = useData();
  const w = useWallet();
  const daily = isDaily(q);
  const loc = useLocation();
  const stats = ledger.quests.get(q.id);
  const t = timeLeft(q);
  const color = RARITY_COLOR[q.rarity];

  // This player's proofs for this quest, with their verdicts.
  const reviewMap = useMemo(() => {
    const m = new Map(reviews.filter((r) => r.payer === q.creator).sort((a, b) => a.at - b.at).map((r) => [r.proof, r]));
    return m;
  }, [reviews, q.creator]);
  const mine = useMemo(() => proofs.filter((p) => p.quest === q.id && p.player === w.address), [proofs, q.id, w.address]);
  const stepState = (i: number): { state: "done" | "pending" | "rejected" | "none"; proof?: Proof } => {
    let best: { state: "done" | "pending" | "rejected" | "none"; proof?: Proof } = { state: "none" };
    for (const p of mine.filter((p) => p.step === i)) {
      const v = judge(q, p, reviewMap);
      if (v === "ok") return { state: "done", proof: p };
      if (v === "pending") best = { state: "pending", proof: p };
      else if (v === "rejected" && best.state === "none") best = { state: "rejected", proof: p };
    }
    return best;
  };
  const states = q.steps.map((_, i) => stepState(i));
  // The first step that isn't done or waiting for review.
  const current = states.findIndex((s) => s.state === "none" || s.state === "rejected");
  const doneCount = states.filter((s) => s.state === "done").length;
  const finished = doneCount === q.steps.length;
  const rank = stats?.finishers.indexOf(w.address ?? "") ?? -1;

  const solvedAt = (wallet: string) => {
    const last = q.steps.length - 1;
    const at = proofs.filter((p) => p.quest === q.id && p.player === wallet && p.step === last && ledger.valid.has(p.id)).map((p) => p.at);
    return at.length ? Math.min(...at) : null;
  };

  const scanCode = scanStep != null ? decodeURIComponent(loc.hash.replace(/^#/, "")) : "";

  const today = daily && !t.over && !t.soon;
  // Other quests to jump into next: today's riddle first, then live quests.
  const next = allQuests
    .filter((x) => x.id !== q.id && !timeLeft(x).over && !timeLeft(x).soon && !ledger.players.get(w.address ?? "")?.finished.includes(x.id))
    .sort((a, b) => Number(isDaily(b)) - Number(isDaily(a)) || b.created - a.created)
    .slice(0, 3);
  const finishers = stats?.finishers ?? [];

  return (
    <main className="page qp">
      <section className={`qp-hero r-${q.rarity}`} style={{ borderColor: `color-mix(in srgb, ${color} 35%, var(--line))` }}>
        <QuestArt seed={q.id} rarity={q.rarity} mode={q.mode} className="cover" />
        <div className="qp-shade" />
        <div className="qp-hero-in">
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="chip rarity">{cap(q.rarity)}</span>
            {daily ? <span className="chip daily"><I.flame /> Daily Riddle</span> : <span className="chip">{q.mode === "field" ? <I.pin /> : <I.globe />} {q.mode === "field" ? q.place || "In the field" : "Online"}</span>}
            {q.arena ? (
              <span className="chip warn">
                <I.swords /> Arena
              </span>
            ) : null}
            <span className={`chip ${t.over ? "" : q.ends ? "live" : ""}`}>{t.label}</span>
          </div>
          <h1>{q.title}</h1>
          <div className="faint" style={{ fontSize: 13.5 }}>
            By <b style={{ color: "var(--text)" }}>{q.host || nameOf(q.creator)}</b> · {ago(q.created)}
          </div>
        </div>
      </section>

      {q.blurb ? <p className="qp-blurb">{q.blurb}</p> : null}

      <div className="qp-rewards">
        <span className="xp">
          <I.gem /> {fmt(q.xp + finishBonus(q))} XP
        </span>
        <span>{stepXp(q)} per step</span>
        <span>+{finishBonus(q)} finish bonus</span>
        <span className="gold">First Blood badge to the first finisher</span>
        {q.arena ? <span>XP counts for your team</span> : null}
      </div>

      {finished ? (
        <div className="qp-done">
          <I.check />
          <div>
            <b>Quest complete · {fmt(q.xp + finishBonus(q))} XP earned</b>
            <div className="muted" style={{ fontSize: 14 }}>
              {rank === 0 ? "You were the first to finish. " : rank > 0 ? `You finished #${rank + 1}. ` : ""}
              {daily && w.address ? <><I.flame className="ico-flame" /> {streakOf(w.address, dailies, ledger).current}-day streak. Next riddle at 00:00 UTC.</> : "Recorded on Solana."}
            </div>
          </div>
        </div>
      ) : null}

      <section className="qp-steps">
        <div className="qp-h">
          <h3>{q.steps.length === 1 ? "The challenge" : "The path"}</h3>
          {q.steps.length > 1 ? <span className="faint">{doneCount} / {q.steps.length} done</span> : null}
        </div>
        {q.steps.map((s, i) => {
          const st = states[i];
          const isCurrent = !finished && i === current && !t.over;
          const reachable = i <= current || current === -1;
          return (
            <div key={i} className={`node ${st.state === "done" ? "done" : isCurrent ? "current" : !reachable ? "locked" : ""}`}>
              <div className="card">
                <div className="row between wrap">
                  <div>
                    <div className="faint" style={{ fontSize: 12, letterSpacing: ".1em", textTransform: "uppercase" }}>
                      {q.steps.length > 1 ? `Step ${i + 1} · ` : ""}
                      {STEP_LABEL[s.kind]}
                    </div>
                    <b style={{ fontSize: 16 }}>{reachable ? s.title : s.sealed ? "Sealed" : s.title}</b>
                  </div>
                  <span className="row" style={{ gap: 8 }}>
                    {isCurrent && st.state !== "pending" && !t.over && !t.soon ? <span className="your-turn">Your turn</span> : null}
                    {st.state === "done" ? <span className="chip ok"><I.check /> Done</span> : <span className="xp" style={{ fontSize: 13 }}>+{stepXp(q)} XP</span>}
                  </span>
                </div>
                {reachable ? (
                  <StepBody q={q} index={i} step={s} active={isCurrent} state={st.state} proof={st.proof} prefill={scanStep === i ? scanCode : ""} closed={t.over || t.soon} />
                ) : (
                  <div className="sealed-clue">
                    <I.lock /> Finish step {i} to reveal this one.
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <section className="qp-sec">
        <div className="qp-h">
          <h3>{daily ? (today ? "Fastest today" : "Fastest") : "Finishers"}</h3>
          <span className="faint">{stats?.players ?? 0} {stats?.players === 1 ? "player" : "players"}</span>
        </div>
        {finishers.length ? (
          <ol className="qp-board">
            {finishers.slice(0, 5).map((f, i) => (
              <li key={f} className={f === w.address ? "me" : ""}>
                <span className={`rank r${i + 1}`}>{i + 1}</span>
                <Crest n={players.get(f)?.crest ?? 0} size={24} />
                <span className="n">{nameOf(f)}{f === w.address ? " (you)" : ""}</span>
                {daily && solvedAt(f) != null ? <span className="faint t">{solveTime(solvedAt(f)! - q.starts)}</span> : null}
              </li>
            ))}
          </ol>
        ) : (
          <div className="faint" style={{ fontSize: 14 }}>
            {t.over ? "Nobody finished this one." : daily ? "Nobody has solved it yet. Be the fastest." : "Nobody has finished yet. The first one takes First Blood."}
          </div>
        )}
      </section>

      {w.address === q.creator ? <CreatorTools q={q} /> : null}

      {next.length ? (
        <section className="qp-sec">
          <div className="qp-h">
            <h3>Keep questing</h3>
            <Link className="link" to="/quests" style={{ fontSize: 14 }}>
              All quests
            </Link>
          </div>
          <div className="qp-next">
            {next.map((x) => (
              <Link key={x.id} to={`/q/${x.id}`} className={`qp-mini r-${x.rarity}`}>
                <div className="thumb">
                  <QuestArt seed={x.id} rarity={x.rarity} mode={x.mode} className="cover" />
                </div>
                <div className="body">
                  <b>{x.title}</b>
                  <span className="faint">
                    {isDaily(x) ? <><I.flame className="ico-flame" /> Daily Riddle</> : `${x.steps.length} ${x.steps.length === 1 ? "step" : "steps"}`} · {timeLeft(x).label}
                  </span>
                </div>
                <span className="xp">+{fmt(x.xp + finishBonus(x))}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="qp-foot faint">
        <a className="link" href={explorerTx(q.tx)} target="_blank" rel="noreferrer">
          Inscribed on Solana · {short(q.tx)} <I.out style={{ width: 12 }} />
        </a>
        {q.ends ? <span> · Ends {new Date(q.ends).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</span> : null}
      </div>
    </main>
  );
}

function StepBody({
  q,
  index,
  step,
  active,
  state,
  proof,
  prefill,
  closed,
}: {
  q: Quest;
  index: number;
  step: Step;
  active: boolean;
  state: "done" | "pending" | "rejected" | "none";
  proof?: Proof;
  prefill: string;
  closed: boolean;
}) {
  const w = useWallet();
  const { refresh } = useData();
  const toast = useToast();
  const [clue, setClue] = useState<string | null>(step.sealed ? null : step.clue ?? null);
  const [sealedTried, setSealedTried] = useState(!step.sealed);
  const [guess, setGuess] = useState(prefill);
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [photo, setPhoto] = useState<{ dataUrl: string; mime: string; bytes: number } | null>(null);
  const [far, setFar] = useState<number | null>(null);

  const [locked, setLocked] = useState(false);
  // Open a sealed clue with the answer to the step before it, if this browser knows it.
  // A Daily Riddle's first clue opens with its day's key instead.
  useEffect(() => {
    if (!step.sealed) return;
    if (index === 0 && isDaily(q)) {
      let stop = false;
      const tryOpen = () =>
        openDaily(q)
          .then((c) => {
            if (stop) return;
            setLocked(c === "locked");
            setClue(c === "locked" ? null : c);
            setSealedTried(true);
          })
          .catch(() => !stop && setSealedTried(true));
      tryOpen();
      // A riddle that hasn't unlocked yet opens by itself at midnight UTC.
      const wait = q.starts - Date.now();
      const id = wait > 0 && wait < DAY ? setTimeout(tryOpen, wait + 1500) : undefined;
      return () => {
        stop = true;
        clearTimeout(id);
      };
    }
    const prev = knownAnswers(q.id)[index - 1];
    if (!prev) {
      setSealedTried(true);
      return;
    }
    unseal(q, index, prev).then((c) => {
      setClue(c);
      setSealedTried(true);
    });
  }, [q, index, step.sealed, state]);

  const run = async (label: string, fn: () => Promise<string>) => {
    if (!w.signer) return w.openPicker(true);
    setBusy(label);
    try {
      const tx = await fn();
      toast(
        <span>
          Proof inscribed on Solana.{" "}
          <a className="link" href={explorerTx(tx)} target="_blank" rel="noreferrer">
            View
          </a>
        </span>,
        "ok",
      );
      refresh();
      w.refreshBalance();
    } catch (err) {
      toast(friendly(err), "bad");
    } finally {
      setBusy(null);
    }
  };

  const tryAnswer = () => {
    if (!w.signer) return w.openPicker(true); // keep what they typed; connect first
    if (!step.lock || !normalize(guess)) return;
    if (!opens(step.lock, q.id, index, guess)) {
      setWrong(true);
      return;
    }
    setWrong(false);
    run("Inscribing your proof…", () => submitSecret(w.signer!, q, index, guess));
  };

  const checkIn = () => {
    if (!step.at) return;
    if (!navigator.geolocation) return toast("This browser can't share its location.", "bad");
    setBusy("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const d = metres(step.at!, here);
        if (d > step.at!.r + 50) {
          setFar(Math.round(d));
          setBusy(null);
          return;
        }
        setFar(null);
        run("Inscribing your check-in…", () => submitPlace(w.signer!, q, index, here));
      },
      (err) => {
        setBusy(null);
        toast(err.code === 1 ? "Allow location access to check in." : "Couldn't get your location. Try again outside.", "bad");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const noWallet = !w.address;
  const canAct = active && !closed;

  return (
    <div>
      {clue ? <div className="clue">{clue}</div> : null}
      {step.sealed && !clue && sealedTried ? (
        <div className="sealed-clue">
          <I.lock />{" "}
          {index === 0 && isDaily(q)
            ? locked
              ? "This riddle unlocks at 00:00 UTC."
              : "Couldn't open today's riddle. Check your connection and reload."
            : `This clue is sealed with the previous answer. Solve step ${index} in this browser to read it.`}
        </div>
      ) : null}
      {step.kind === "place" && step.at ? (
        <div className="faint" style={{ fontSize: 13, marginTop: 8 }}>
          Check in within {step.at.r} m of the spot.{" "}
          <a className="link" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${step.at.lat}&mlon=${step.at.lng}#map=17/${step.at.lat}/${step.at.lng}`}>
            Open map
          </a>
        </div>
      ) : null}
      {step.hint && state !== "done" && !(closed && !timeLeft(q).soon) ? (
        showHint ? (
          <div className="faint" style={{ fontSize: 14, marginTop: 8 }}>
            Hint: {step.hint}
          </div>
        ) : (
          <button className="btn sm ghost" style={{ marginTop: 8, paddingLeft: 0 }} onClick={() => setShowHint(true)}>
            <I.eye /> Show hint
          </button>
        )
      ) : null}

      {state === "done" ? (
        <div className="row" style={{ marginTop: 10 }}>
          <span className="chip ok">
            <I.check /> Proven
          </span>
          {proof ? (
            <a className="link" style={{ fontSize: 13 }} href={explorerTx(proof.tx)} target="_blank" rel="noreferrer">
              on-chain record
            </a>
          ) : null}
        </div>
      ) : state === "pending" ? (
        <div className="chip warn" style={{ marginTop: 10 }}>
          Photo sent. Waiting for the creator to review it.
        </div>
      ) : canAct ? (
        <div style={{ marginTop: 12 }}>
          {state === "rejected" ? (
            <div className="chip bad" style={{ marginBottom: 10 }}>
              The creator didn't accept your last photo. Try another.
            </div>
          ) : null}
          {step.kind === "answer" || step.kind === "qr" ? (
            <form
              className="answer-box"
              onSubmit={(e) => {
                e.preventDefault();
                tryAnswer();
              }}
            >
              <label className="answer-label" htmlFor={`answer-${index}`}>
                <I.key /> {step.kind === "qr" ? "Enter the code" : "Your answer"}
              </label>
              <div className="answer-row">
                <input
                  id={`answer-${index}`}
                  className="input answer-input"
                  placeholder={step.kind === "qr" ? "Code under the QR, e.g. K7QM-4XHT-9WPA" : "Type your answer here"}
                  value={guess}
                  onChange={(e) => {
                    setGuess(e.target.value);
                    setWrong(false);
                  }}
                  autoCapitalize="off"
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="send"
                />
                <button className="btn primary answer-go" disabled={!!busy || (!noWallet && !normalize(guess))}>
                  {busy ? <Spinner /> : <I.check />} {noWallet ? "Connect to answer" : "Submit"}
                </button>
              </div>
              {wrong ? (
                <span className="chip bad">That's not it. Check the spelling and try again.</span>
              ) : (
                <div className="answer-help">
                  {step.kind === "qr"
                    ? "Scan the QR with your phone camera and it opens here with the code filled in."
                    : "Capitals and spaces don't matter. Wrong guesses are free."}
                </div>
              )}
            </form>
          ) : null}
          {step.kind === "place" ? (
            <div className="row wrap">
              <button className="btn primary" disabled={!!busy} onClick={checkIn}>
                {busy ? <Spinner /> : <I.locate />} {noWallet ? "Connect to check in" : "I'm here"}
              </button>
              {far != null ? <span className="chip bad">You're about {fmt(far)} m away.</span> : null}
            </div>
          ) : null}
          {step.kind === "photo" ? (
            <div className="stack">
              <label className="btn" style={{ alignSelf: "flex-start" }}>
                <I.camera /> {photo ? "Choose another photo" : "Take or choose a photo"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      setPhoto(await compressPhoto(f));
                    } catch (err) {
                      toast(friendly(err), "bad");
                    }
                  }}
                />
              </label>
              {photo ? (
                <div className="row wrap" style={{ alignItems: "flex-end" }}>
                  <img src={photo.dataUrl} alt="Your proof" style={{ maxHeight: 180, borderRadius: 8, border: "1px solid var(--line-2)" }} />
                  <div className="stack">
                    <span className="faint" style={{ fontSize: 13 }}>
                      {Math.round(photo.bytes / 1024)} KB, inscribed on Solana for the creator to review.
                    </span>
                    <button className="btn primary" disabled={!!busy} onClick={() => run("Inscribing your photo…", () => submitPhoto(w.signer!, q, index, photo))}>
                      {busy ? <Spinner /> : <I.check />} {noWallet ? "Connect to send" : "Send proof"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
          {busy ? (
            <div className="faint" style={{ fontSize: 13, marginTop: 8 }}>
              {busy}
            </div>
          ) : null}
        </div>
      ) : closed && (active || index === 0) ? (
        <div className="faint" style={{ marginTop: 10 }}>
          {timeLeft(q).soon ? "This quest hasn't started yet." : "This quest has ended."}
        </div>
      ) : null}
    </div>
  );
}

