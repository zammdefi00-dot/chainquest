import { useState } from "react";
import { friendly } from "../chain/net";
import { useWallet } from "../wallet/wallet";
import { Sigil } from "./art";
import { I } from "./icons";

export function WalletPicker() {
  const w = useWallet();
  const [err, setErr] = useState<string | null>(null);
  const close = () => w.openPicker(false);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="panel ornate modal" role="dialog" aria-modal="true" aria-labelledby="wp-title">
        <div className="panel-head">
          <div className="row">
            <Sigil size={34} />
            <h3 id="wp-title">Enter the realm</h3>
          </div>
          <button className="icon-btn" onClick={close} aria-label="Close">
            <I.x />
          </button>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          Sign in with Google or connect a Solana wallet. Your quests, proofs and achievements are written to Solana devnet under this address.
        </p>
        <div className="stack">
          <button
            className="wallet-opt google"
            disabled={!w.google.ready}
            onClick={() => {
              setErr(null);
              w.openPicker(false);
              w.google.signIn();
            }}
          >
            <span className="gi" style={{ display: "grid", placeItems: "center", background: "#fff", borderRadius: 10 }}>
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
              </svg>
            </span>
            <span>
              Continue with Google
              <div className="faint" style={{ fontSize: 12, fontWeight: 500 }}>
                No wallet needed. We make one for you.
              </div>
            </span>
            <span className="grow" style={{ flex: 1 }} />
            <span className="chip ok">Easiest</span>
          </button>
          <hr className="divider" />
          {w.options.map((o) => (
            <button
              key={o.name}
              className="wallet-opt"
              disabled={w.connecting}
              onClick={() => {
                setErr(null);
                w.connect(o.name).catch((e) => setErr(friendly(e)));
              }}
            >
              <img src={o.icon} alt="" />
              {o.name}
              <span className="grow" style={{ flex: 1 }} />
              {w.connecting ? <span className="spin" /> : <span className="chip ok">Detected</span>}
            </button>
          ))}
          {!w.options.length ? (
            <div className="muted" style={{ fontSize: 14 }}>
              No wallet found in this browser. Install{" "}
              <a className="link" href="https://phantom.com" target="_blank" rel="noreferrer">
                Phantom
              </a>{" "}
              or{" "}
              <a className="link" href="https://solflare.com" target="_blank" rel="noreferrer">
                Solflare
              </a>
              , switch it to devnet, or play with a guest wallet.
            </div>
          ) : null}
          <hr className="divider" />
          <button className="wallet-opt" onClick={w.useGuest}>
            <span className="gi" style={{ display: "grid", placeItems: "center", background: "var(--panel-3)", border: "1px solid var(--line-2)" }}>
              <I.key />
            </span>
            <span>
              Guest wallet
              <div className="faint" style={{ fontSize: 12, fontWeight: 500 }}>
                A key kept in this browser. Good for trying it out.
              </div>
            </span>
          </button>
          {err ? <div className="chip bad" style={{ whiteSpace: "normal" }}>{err}</div> : null}
        </div>
      </div>
    </div>
  );
}
