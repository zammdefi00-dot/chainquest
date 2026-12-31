import { useEffect } from "react";
import { GoogleMark } from "../wallet/google";
import { useWallet } from "../wallet/wallet";
import { I } from "./icons";

const PERKS = [
  { icon: <I.key />, title: "No wallet, no seed phrase", text: "Sign in with Google and we make your Solana wallet for you." },
  { icon: <I.drop />, title: "Free fuel to start", text: "Devnet SOL lands in your wallet, so your first solve just works." },
  { icon: <I.shield />, title: "Yours forever", text: "Every solve, streak and badge is sealed on Solana under your name." },
];

/** ChainQuest's own sign-in window: one tap sends the player straight to Google. */
export function SignIn() {
  const w = useWallet();
  const { signIn, loading, error: err } = w.google;
  const close = () => w.openPicker(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="signin" role="dialog" aria-modal="true" aria-labelledby="si-title">
        <button className="icon-btn si-x" onClick={close} aria-label="Close">
          <I.x />
        </button>
        <div className="si-art" aria-hidden="true">
          <div className="si-rays" />
          <img src="/chest.webp" alt="" />
        </div>
        <div className="si-body">
          <div className="si-kick">Season I · The First Chains</div>
          <h2 id="si-title">
            Begin your <em>quest</em>
          </h2>
          <p className="si-lede">One tap and you're in. Solve riddles, keep your streak alive and leave your mark on-chain.</p>
          <ul className="si-perks">
            {PERKS.map((p) => (
              <li key={p.title}>
                <span className="si-ic">{p.icon}</span>
                <span>
                  <b>{p.title}</b>
                  {p.text}
                </span>
              </li>
            ))}
          </ul>
          <button className="si-google" onClick={signIn} disabled={loading}>
            {loading ? <span className="spin" /> : <GoogleMark />}
            {loading ? "Opening Google…" : "Continue with Google"}
          </button>
          {err ? <div className="chip bad si-err">{err}</div> : null}
          <p className="si-fine">
            By continuing you agree to our{" "}
            <a className="link" href="/privacy.html" target="_blank" rel="noreferrer">
              privacy policy
            </a>
            . We never post or share anything from your Google account.
          </p>
        </div>
      </div>
    </div>
  );
}
