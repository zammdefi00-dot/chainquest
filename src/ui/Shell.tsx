import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useData } from "../chain/data";
import { short } from "../chain/net";
import { useWallet } from "../wallet/wallet";
import { Crest, Sigil } from "./art";
import { I } from "./icons";
import { WalletPicker } from "./WalletPicker";
import { PhonePreview } from "./PhonePreview";
import { Fuel } from "./Fuel";
import { Updater } from "./Updater";

const NAV = [
  { to: "/", label: "Hub", icon: I.hub, end: true },
  { to: "/quests", label: "Quests", icon: I.compass },
  { to: "/create", label: "Create", icon: I.plus },
  { to: "/board", label: "Leaderboard", icon: I.trophy },
  { to: "/me", label: "Profile", icon: I.user },
];

const CRUMB: Record<string, string> = { "": "Hub", quests: "Quest board", create: "Forge a quest", board: "Leaderboard", me: "Your profile", q: "Quest", scan: "Checkpoint" };

export function Shell() {
  const loc = useLocation();
  // A new page starts at the top, not wherever the last page was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  const { loading, synced, players } = useData();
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
          <span className={`net ${loading || !synced ? "syncing" : ""} hide-sm`} title="ChainQuest reads everything straight from Solana">
            <i /> {loading || !synced ? "Syncing with Solana" : "Devnet · live"}
          </span>
          {w.address ? (
            <NavLink to="/me" className="btn sm" title={w.walletName ?? ""}>
              <Crest n={me?.crest ?? 0} size={22} />
              {me?.name || short(w.address)}
            </NavLink>
          ) : (
            <button className="btn sm primary" onClick={() => w.openPicker(true)}>
              <I.wallet /> Connect
            </button>
          )}
        </header>
        <Outlet />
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
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `${isActive ? "active" : ""} ${n.to === "/create" ? "create" : ""}`}>
            <n.icon />
            {n.label === "Leaderboard" ? "Ranks" : n.label}
          </NavLink>
        ))}
      </nav>
      {w.pickerOpen ? <WalletPicker /> : null}
      {import.meta.env.DEV ? <PhonePreview /> : null}
      <Fuel />
      <Updater />
    </div>
  );
}
