import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { blankStep, publishQuest, type Draft, type DraftStep } from "../chain/actions";
import { useData } from "../chain/data";
import { friendly } from "../chain/net";
import { normalize, qrSecret } from "../chain/proof";
import { RARITIES, RARITY_XP, STEP_LABEL, type Rarity, type StepKind } from "../chain/types";
import { useWallet } from "../wallet/wallet";
import { QuestArt, RARITY_COLOR } from "../ui/art";
import { I } from "../ui/icons";
import { KIND_ICON, Spinner, cap, fmt, useToast } from "../ui/kit";
import { PickMap } from "../ui/QuestMap";

const KINDS: StepKind[] = ["answer", "qr", "place", "photo"];
const KIND_HINT: Record<StepKind, string> = {
  answer: "Players type the answer",
  qr: "Players scan a code you hide",
  place: "Players check in at a spot",
  photo: "Players send a photo, you approve",
};
const CLUE_PLACEHOLDER: Record<StepKind, string> = {
  answer: "Write the riddle. e.g. I have keys but open no locks. What am I?",
  qr: "Where should players look for the code? (optional)",
  place: "How do players find the spot?",
  photo: "What must the photo show?",
};

const toLocal = (ms: number) => (ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export function Create() {
  const w = useWallet();
  const { refresh } = useData();
  const toast = useToast();
  const nav = useNavigate();
  const [d, setD] = useState<Draft>({
    title: "",
    blurb: "",
    mode: "online",
    place: "",
    lat: null,
    lng: null,
    rarity: "uncommon",
    xp: RARITY_XP.uncommon,
    host: "",
    arena: false,
    starts: 0,
    ends: 0,
    sealClues: true,
    steps: [blankStep("answer")],
  });
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [seed] = useState(() => Math.random().toString(36).slice(2));

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((c) => ({ ...c, [k]: v }));
  const setStep = (i: number, patch: Partial<DraftStep>) => setD((c) => ({ ...c, steps: c.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const addStep = (k: StepKind) => setD((c) => ({ ...c, steps: [...c.steps, blankStep(k)] }));
  const removeStep = (i: number) => setD((c) => ({ ...c, steps: c.steps.filter((_, j) => j !== i) }));

  const problems: string[] = [];
  if (!d.title.trim()) problems.push("Add a title");
  if (d.mode === "field" && d.lat == null) problems.push("Pin the start on the map");
  if (d.ends && d.ends < Date.now()) problems.push("End time is in the past");
  d.steps.forEach((s, i) => {
    if (s.kind === "answer" && !s.clue.trim()) problems.push(`Step ${i + 1}: write the riddle`);
    if (s.kind === "answer" && !normalize(s.answer)) problems.push(`Step ${i + 1}: add the answer`);
    if (s.kind === "place" && !s.at) problems.push(`Step ${i + 1}: tap the map`);
    if ((s.kind === "place" || s.kind === "photo") && !s.clue.trim()) problems.push(`Step ${i + 1}: add instructions`);
  });

  const publish = async () => {
    if (!w.signer) return w.openPicker(true);
    setBusy(true);
    setPct(0);
    try {
      // Steps are titled by their type: one less field to fill in.
      const draft = { ...d, steps: d.steps.map((s) => ({ ...s, title: STEP_LABEL[s.kind] })) };
      const kit = await publishQuest(w.signer, draft, setPct);
      toast("Your quest is live on Solana.", "ok");
      await refresh();
      w.refreshBalance();
      nav(`/q/${kit.id}`);
    } catch (err) {
      toast(friendly(err), "bad");
    } finally {
      setBusy(false);
    }
  };

  const total = d.xp + Math.round(d.xp * 0.25);

  return (
    <main className="page">
      <header className="board-head">
        <div>
          <span className="eyebrow">Quest forge</span>
          <h1 className="page-title">Forge a quest</h1>
          <p className="muted" style={{ margin: "8px 0 0" }}>
            Three parts: what it is, the steps, the reward.
          </p>
        </div>
      </header>

      <div className="forge" data-split>
        <div className="stack lg">
          {/* 1. the quest */}
          <section className="forge-card">
            <div className="forge-num">1</div>
            <div className="stack">
              <h3>What's the quest?</h3>
              <input className="input big" maxLength={80} value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="Quest title, e.g. The Lighthouse Cipher" aria-label="Title" />
              <textarea className="input" rows={2} maxLength={600} value={d.blurb} onChange={(e) => set("blurb", e.target.value)} placeholder="The story in a sentence or two (optional)" aria-label="Story" />
              <div className="choice-2">
                <button type="button" className={d.mode === "online" ? "on" : ""} onClick={() => set("mode", "online")}>
                  <I.globe /> <b>Online</b>
                  <span>Play from anywhere</span>
                </button>
                <button type="button" className={d.mode === "field" ? "on" : ""} onClick={() => set("mode", "field")}>
                  <I.pin /> <b>In the real world</b>
                  <span>Players go to places</span>
                </button>
              </div>
              {d.mode === "field" ? (
                <>
                  <input className="input" maxLength={80} value={d.place} onChange={(e) => set("place", e.target.value)} placeholder="Area name, e.g. Old Harbour" aria-label="Area name" />
                  <PickMap value={d.lat != null && d.lng != null ? { lat: d.lat, lng: d.lng } : null} onPick={(p) => setD((c) => ({ ...c, lat: p.lat, lng: p.lng }))} height={240} />
                  <span className="faint" style={{ fontSize: 13 }}>Tap where the quest starts.</span>
                </>
              ) : null}
            </div>
          </section>

          {/* 2. steps */}
          <section className="forge-card">
            <div className="forge-num">2</div>
            <div className="stack">
              <h3>The steps</h3>
              {d.steps.map((s, i) => (
                <StepCard key={i} i={i} s={s} onChange={(p) => setStep(i, p)} onRemove={d.steps.length > 1 ? () => removeStep(i) : undefined} />
              ))}
              {d.steps.length < 12 ? (
                <div>
                  <div className="faint" style={{ fontSize: 13, marginBottom: 8 }}>Add a step</div>
                  <div className="kind-pick">
                    {KINDS.map((k) => {
                      const Icon = KIND_ICON[k];
                      return (
                        <button key={k} type="button" onClick={() => addStep(k)}>
                          <Icon /> {STEP_LABEL[k]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {/* 3. reward */}
          <section className="forge-card">
            <div className="forge-num">3</div>
            <div className="stack">
              <h3>The reward</h3>
              <div className="rarity-pick">
                {RARITIES.map((r) => (
                  <button key={r} type="button" className={d.rarity === r ? "on" : ""} style={{ ["--rc" as string]: RARITY_COLOR[r] }} onClick={() => setD((c) => ({ ...c, rarity: r as Rarity, xp: RARITY_XP[r] }))}>
                    <i />
                    <b>{cap(r)}</b>
                    <span>{fmt(RARITY_XP[r] + Math.round(RARITY_XP[r] * 0.25))} XP</span>
                  </button>
                ))}
              </div>

              <button type="button" className="more-toggle" onClick={() => setMore(!more)} aria-expanded={more}>
                {more ? <I.up /> : <I.down />} More options
              </button>
              {more ? (
                <div className="stack">
                  <input className="input" maxLength={40} value={d.host} onChange={(e) => set("host", e.target.value)} placeholder="Hosted by: your community, project or business (optional)" aria-label="Hosted by" />
                  <label className="field">
                    Ends (optional)
                    <input className="input" type="datetime-local" value={toLocal(d.ends)} onChange={(e) => set("ends", e.target.value ? new Date(e.target.value).getTime() : 0)} />
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={d.arena} onChange={(e) => set("arena", e.target.checked)} />
                    <span>
                      Arena: Community vs Community
                      <div className="faint" style={{ fontSize: 13 }}>Players' XP here also counts for their team.</div>
                    </span>
                  </label>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        <aside className="forge-side">
          <div className={`qcard r-${d.rarity}`} style={{ pointerEvents: "none" }}>
            <div className="art">
              <QuestArt seed={seed} rarity={d.rarity} mode={d.mode} />
              <div className="tags">
                <span className="chip rarity">{cap(d.rarity)}</span>
                {d.arena ? <span className="chip warn">Arena</span> : null}
              </div>
            </div>
            <div className="body">
              <div className="title">{d.title || "Your quest title"}</div>
              <div className="qc-row">
                <span className="faint" style={{ fontSize: 12.5 }}>
                  {d.steps.length} {d.steps.length === 1 ? "step" : "steps"}
                  {d.place ? ` · ${d.place}` : ""}
                </span>
                <span className="xp">
                  <I.gem /> {fmt(total)} XP
                </span>
              </div>
            </div>
          </div>
          <div className="stack" style={{ marginTop: 14 }}>
            {problems.length ? (
              <div className="todo">
                {problems.slice(0, 4).map((p) => (
                  <span key={p}>
                    <i /> {p}
                  </span>
                ))}
              </div>
            ) : (
              <span className="chip ok" style={{ alignSelf: "flex-start" }}>
                <I.check /> Ready to publish
              </span>
            )}
            <button className="btn primary lg block" disabled={busy || problems.length > 0} onClick={publish}>
              {busy ? <Spinner /> : <I.scroll />} {busy ? `Publishing… ${Math.round(pct)}%` : w.address ? "Publish quest" : "Connect to publish"}
            </button>
            <span className="faint" style={{ fontSize: 12.5, textAlign: "center" }}>
              Saved on Solana devnet. Can't be edited after publishing.
            </span>
          </div>
        </aside>
      </div>
    </main>
  );
}

function StepCard({ i, s, onChange, onRemove }: { i: number; s: DraftStep; onChange: (p: Partial<DraftStep>) => void; onRemove?: () => void }) {
  const Icon = KIND_ICON[s.kind];
  return (
    <div className="step-card">
      <div className="step-top">
        <span className="step-badge">
          <Icon /> Step {i + 1}
        </span>
        <div className="kind-mini" role="radiogroup" aria-label="Step type">
          {KINDS.map((k) => {
            const KI = KIND_ICON[k];
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={s.kind === k}
                className={s.kind === k ? "on" : ""}
                title={STEP_LABEL[k]}
                onClick={() => onChange({ kind: k, answer: k === "qr" ? qrSecret() : s.kind === "qr" ? "" : s.answer })}
              >
                <KI />
              </button>
            );
          })}
        </div>
        {onRemove ? (
          <button type="button" className="icon-btn sm" onClick={onRemove} aria-label={`Remove step ${i + 1}`}>
            <I.trash />
          </button>
        ) : null}
      </div>
      <div className="faint" style={{ fontSize: 13 }}>
        {STEP_LABEL[s.kind]}: {KIND_HINT[s.kind]}
      </div>
      <textarea className="input" rows={2} maxLength={1500} value={s.clue} onChange={(e) => onChange({ clue: e.target.value })} placeholder={CLUE_PLACEHOLDER[s.kind]} aria-label="Clue" />
      {s.kind === "answer" ? (
        <input className="input" value={s.answer} onChange={(e) => onChange({ answer: e.target.value })} placeholder="The answer (capitals and spaces don't matter)" autoComplete="off" aria-label="Answer" />
      ) : null}
      {s.kind === "qr" ? (
        <div className="qr-note">
          <I.qr /> Code <span className="mono">{s.answer}</span> · print it from the quest page after publishing
        </div>
      ) : null}
      {s.kind === "place" ? <PickMap value={s.at} radius={s.at?.r ?? 60} onPick={(p) => onChange({ at: { ...p, r: s.at?.r ?? 60 } })} height={220} /> : null}
    </div>
  );
}
