import { GoogleMark } from "../wallet/google";
import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useData } from "../chain/data";
import { short } from "../chain/net";
import { useWallet } from "../wallet/wallet";
import { Crest, Sigil } from "./art";
import { I } from "./icons";
import { SignIn } from "./SignIn";
import { PhonePreview } from "./PhonePreview";
import { Fuel } from "./Fuel";
import { Updater } from "./Updater";

const NAV = [
  { to: "/", label: "Hub", icon: I.hub, end: true },
  { to: "/quests", label: "Quests", icon: I.compass },
  { to: "/create", label: "Create", icon: I.plus },
  { to: "/arcade", label: "Arcade", icon: I.gamepad },
  { to: "/board", label: "Leaderboard", icon: I.trophy },
  { to: "/me", label: "Profile", icon: I.user },
];

// Phones get five tabs with the Arcade in the middle; Create stays one tap away on the Hub and Quests pages.
const MOBILE_NAV = ["/", "/quests", "/arcade", "/board", "/me"].map((to) => NAV.find((n) => n.to === to)!);

const CRUMB: Record<string, string> = { arcade: "Arcade", "": "Hub", quests: "Quest board", create: "Forge a quest", board: "Leaderboard", me: "Your profile", q: "Quest", scan: "Checkpoint" };

// Add ?cqdebug=1 to the address once to show sign-in status at the bottom of the page (cleared with ?cqdebug=0).
const DEBUG = (() => {
  const q = new URLSearchParams(location.search).get("cqdebug");
  if (q != null) localStorage.setItem("cq:debug", q);
  return localStorage.getItem("cq:debug") === "1";
})();

export function Shell() {
  const loc = useLocation();
  // A new page starts at the top, not wherever the last page was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  const { players } = useData();
  const w = useWallet();
  const me = w.address ? players.get(w.address) : undefined;
  return (
    <div className="shell">
      <aside className="side">
        <NavLink to="/" aria-label="ChainQuest home">
          <Sigil className="logo" />
        </NavLink>
        <a className="built-on" href="https://iqlabs.dev" target="_blank" rel="noreferrer">
          Built on <b>IQ Labs</b>
        </a>
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav ${isActive ? "active" : ""}`}>
            <n.icon />
            <span className="tip">{n.label}</span>
          </NavLink>
        ))}
        <div className="spacer" />
        <a className="nav" href="https://faucet.solana.com" target="_blank" rel="noreferrer">
          <I.drop />
          <span className="tip">Get devnet SOL</span>
        </a>
      </aside>
      <div className="main">
        <header className="top">
          <NavLink to="/" className="brand">
            <Sigil size={30} />
            <span>
              CHAINQUEST
              <span className="tagline">
                BUILT ON <b>IQ LABS</b>
              </span>
            </span>
          </NavLink>
          <span className="crumb">{CRUMB[loc.pathname.split("/")[1] ?? ""] ?? ""}</span>
          <span className="grow" />
          {w.address ? (
            <NavLink to="/me" className="btn sm" title={w.walletName ?? ""}>
              <Crest n={me?.crest ?? 0} size={22} />
              {me?.name || short(w.address)}
            </NavLink>
          ) : w.google.pending ? (
            <span className="btn sm" aria-live="polite">
              <span className="spin" /> Setting up…
            </span>
          ) : (
            <button className="btn sm primary" onClick={() => w.openPicker(true)}>
              <GoogleMark /> <span className="hide-sm">Continue with Google</span><span className="show-sm">Sign in</span>
            </button>
          )}
        </header>
        <Outlet />
        {DEBUG ? <div className="cq-debug">{w.google.debug}</div> : null}
        <footer className="site-foot">
          <div className="row" style={{ gap: 10 }}>
            <Sigil size={26} />
            <span>
              <b>ChainQuest</b> <span className="faint">· every solve written to Solana</span>
            </span>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <a className="foot-x" href="https://x.com/iqchainquest" target="_blank" rel="noreferrer" aria-label="ChainQuest on X">
              <I.xlogo /> @iqchainquest
            </a>
          </div>
        </footer>
      </div>
      <nav className="mobile-nav">
        {MOBILE_NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `${isActive ? "active" : ""} ${n.to === "/arcade" ? "create" : ""}`}>
            <n.icon />
            {n.label === "Leaderboard" ? "Ranks" : n.label}
          </NavLink>
        ))}
      </nav>
      {w.pickerOpen ? <SignIn /> : null}
      {import.meta.env.DEV ? <PhonePreview /> : null}
      <Fuel />
      <Updater />
    </div>
  );
}
