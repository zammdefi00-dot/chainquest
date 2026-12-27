import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { loadKit, review } from "../chain/actions";
import { useData } from "../chain/data";
import { friendly } from "../chain/net";
import { readMedia } from "../chain/store";
import type { Proof, Quest } from "../chain/types";
import { useWallet } from "../wallet/wallet";
import { Sigil } from "../ui/art";
import { I } from "../ui/icons";
import { Copy, Spinner, ago, useToast } from "../ui/kit";

export const scanUrl = (q: string, step: number, secret: string) => `${location.origin}/scan/${q}/${step}#${encodeURIComponent(secret)}`;

export function CreatorTools({ q }: { q: Quest }) {
  const { ledger } = useData();
  const kit = loadKit(q.id);
  const qrSteps = kit?.secrets.filter((s) => s.kind === "qr") ?? [];
  const pending = ledger.pending.filter((p) => p.quest === q.id);
  const [printing, setPrinting] = useState(false);
  const share = `${location.origin}/q/${q.id}`;

  return (
    <div className="panel glow">
      <span className="eyebrow">Creator tools</span>
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="row between">
          <span className="muted" style={{ fontSize: 14 }}>Share link</span>
          <Copy text={share} />
        </div>
        {q.steps.some((s) => s.kind === "qr") ? (
          kit ? (
            <button className="btn" onClick={() => setPrinting(true)}>
              <I.print /> Print QR checkpoints ({qrSteps.length})
            </button>
          ) : (
            <div className="faint" style={{ fontSize: 13 }}>
              The QR secrets were saved in the browser you created this quest in. Open it there to print them.
            </div>
          )
        ) : null}
        {kit?.secrets.some((s) => s.kind === "answer") ? (
          <details>
            <summary className="muted" style={{ cursor: "pointer", fontSize: 14 }}>
              Riddle answers (only you can see these)
            </summary>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14 }}>
              {kit.secrets
                .filter((s) => s.kind === "answer")
                .map((s) => (
                  <li key={s.step}>
                    Step {s.step + 1}: <b>{s.secret}</b>
                  </li>
                ))}
            </ul>
          </details>
        ) : null}
        <hr className="divider" style={{ margin: "8px 0" }} />
        <div className="row between">
          <b style={{ fontSize: 14 }}>Photos to review</b>
          <span className={`chip ${pending.length ? "warn" : ""}`}>{pending.length}</span>
        </div>
        {pending.slice(0, 10).map((p) => (
          <ReviewItem key={p.id} q={q} p={p} />
        ))}
        {!pending.length ? <div className="faint" style={{ fontSize: 13 }}>Nothing waiting.</div> : null}
      </div>
      {printing && kit ? <PrintKit q={q} secrets={qrSteps} onClose={() => setPrinting(false)} /> : null}
    </div>
  );
}

function ReviewItem({ q, p }: { q: Quest; p: Proof }) {
  const { nameOf, refresh } = useData();
  const w = useWallet();
  const toast = useToast();
  const [img, setImg] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (p.media) readMedia(p.media).then(setImg);
  }, [p.media]);
  const act = async (ok: boolean) => {
    if (!w.signer) return;
    setBusy(true);
    try {
      await review(w.signer, q.id, p.id, ok);
      toast(ok ? "Approved. Their XP is on the board." : "Rejected.", "ok");
      refresh();
    } catch (err) {
      toast(friendly(err), "bad");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 8, padding: 10 }}>
      <div className="row between" style={{ fontSize: 13, marginBottom: 8 }}>
        <span>
          <b>{nameOf(p.player)}</b> · step {p.step + 1}
        </span>
        <span className="faint">{ago(p.at)}</span>
      </div>
      {img === undefined ? <Spinner /> : img ? <img src={img} alt="Photo proof" style={{ borderRadius: 6, maxHeight: 220, margin: "0 auto" }} /> : <div className="faint">Couldn't load the photo.</div>}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn sm primary" disabled={busy} onClick={() => act(true)}>
          <I.check /> Approve
        </button>
        <button className="btn sm" disabled={busy} onClick={() => act(false)}>
          <I.x /> Reject
        </button>
      </div>
    </div>
  );
}

function PrintKit({ q, secrets, onClose }: { q: Quest; secrets: { step: number; title: string; secret: string }[]; onClose: () => void }) {
  const [codes, setCodes] = useState<string[]>([]);
  useEffect(() => {
    Promise.all(secrets.map((s) => QRCode.toDataURL(scanUrl(q.id, s.step, s.secret), { margin: 1, width: 520, color: { dark: "#07090B", light: "#FFFFFF" } }))).then(setCodes);
  }, [q.id, secrets]);
  return createPortal(
    <div className="scrim print-root" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal" style={{ width: "min(760px, 100%)" }}>
        <div className="panel-head no-print">
          <h3>QR checkpoints</h3>
          <div className="row">
            <button className="btn sm primary" onClick={() => window.print()}>
              <I.print /> Print
            </button>
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              <I.x />
            </button>
          </div>
        </div>
        <p className="muted no-print" style={{ marginTop: 0, fontSize: 14 }}>
          Print these and hide them where the quest says. Anyone who scans one opens the step with the code filled in. Keep them secret until then.
        </p>
        <div className="print-sheet">
          {secrets.map((s, i) => (
            <div key={s.step} className="print-card">
              <div className="row" style={{ gap: 8 }}>
                <Sigil size={26} />
                <b style={{ fontFamily: "var(--display)", letterSpacing: ".08em" }}>CHAINQUEST</b>
              </div>
              {codes[i] ? <img src={codes[i]} alt={`QR for step ${s.step + 1}`} /> : <Spinner />}
              <div style={{ fontWeight: 700 }}>{q.title}</div>
              <div style={{ fontSize: 13 }}>
                Step {s.step + 1}: {s.title}
              </div>
              <div className="mono" style={{ fontSize: 15, letterSpacing: ".08em" }}>
                {s.secret}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
