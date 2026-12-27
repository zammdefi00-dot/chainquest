import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { finishBonus } from "../chain/score";
import { STEP_LABEL, type Quest } from "../chain/types";
import { useData } from "../chain/data";
import { QuestArt } from "./art";
import { I } from "./icons";

// ---------- toasts ----------
type Toast = { id: number; text: ReactNode; tone: "ok" | "bad" | "info" };
const ToastCtx = createContext<(text: ReactNode, tone?: Toast["tone"]) => void>(() => {});
export function Toasts({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: ReactNode, tone: Toast["tone"] = "info") => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, text, tone }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), tone === "bad" ? 7000 : 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------- helpers ----------
export const fmt = (n: number) => n.toLocaleString("en-US");

export function timeLeft(q: Quest, now = Date.now()): { label: string; live: boolean; over: boolean; soon: boolean } {
  if (q.starts && now < q.starts) return { label: `Starts in ${span(q.starts - now)}`, live: false, over: false, soon: true };
  if (q.ends && now > q.ends) return { label: "Ended", live: false, over: true, soon: false };
  if (q.ends) return { label: `${span(q.ends - now)} left`, live: true, over: false, soon: false };
  return { label: "Always open", live: true, over: false, soon: false };
}

export function span(ms: number): string {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${Math.max(1, m)}m`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

export const ago = (t: number) => `${span(Date.now() - t)} ago`;

export function Spinner() {
  return <span className="spin" aria-label="Loading" />;
}

export function Progress({ value, max, tone, lg }: { value: number; max: number; tone?: "gold" | "arcane" | "frost"; lg?: boolean }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`bar ${tone ?? ""} ${lg ? "lg" : ""}`} role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Copy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn sm ghost"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
    >
      {done ? <I.check /> : <I.copy />} {done ? "Copied" : label}
    </button>
  );
}

// ---------- quest card ----------
export const KIND_ICON = { answer: I.key, qr: I.qr, place: I.pin, photo: I.camera } as const;
export function QuestCard({ q }: { q: Quest }) {
  const { ledger, nameOf } = useData();
  const stats = ledger.quests.get(q.id);
  const t = timeLeft(q);
  const kinds = [...new Set(q.steps.map((s) => s.kind))];
  return (
    <Link to={`/q/${q.id}`} className={`qcard r-${q.rarity}`}>
      <div className="art">
        <QuestArt seed={q.id} rarity={q.rarity} mode={q.mode} />
        <div className="tags">
          <span className={`chip rarity`}>{cap(q.rarity)}</span>
          <span className="chip">{q.mode === "field" ? <I.pin /> : <I.globe />} {q.mode === "field" ? "Field" : "Online"}</span>
          {q.arena ? (
            <span className="chip warn">
              <I.swords /> Arena
            </span>
          ) : null}
        </div>
      </div>
      <div className="body">
        <div className="title">{q.title}</div>
        <div className="meta">
          <span>
            <I.scroll /> {q.steps.length} steps
          </span>
          {q.place ? (
            <span>
              <I.pin /> {q.place}
            </span>
          ) : null}
          <span>
            <I.users /> {stats?.players ?? 0} playing
          </span>
        </div>
        <div className="qc-row">
          <span className="faint" style={{ fontSize: 12.5 }}>by {q.host || nameOf(q.creator)}</span>
          <span className="kinds">
            {kinds.map((k) => {
              const Icon = KIND_ICON[k];
              return (
                <span key={k} title={STEP_LABEL[k]}>
                  <Icon />
                </span>
              );
            })}
          </span>
        </div>
        <div className="foot">
          <span className="xp">
            <I.gem /> {fmt(q.xp + finishBonus(q))} XP
          </span>
          <span className={`chip ${t.over ? "" : t.soon ? "warn" : t.live && q.ends ? "live" : ""}`}>{t.label}</span>
        </div>
      </div>
    </Link>
  );
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <I.compass />
      <h3>{title}</h3>
      {children ? <div style={{ marginTop: 8 }}>{children}</div> : null}
    </div>
  );
}
