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
          Connect a Solana wallet. Your quests, proofs and achievements are written to Solana devnet under this address.
        </p>
        <div className="stack">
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
