import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

// Dev-only: shows the current page inside an iPhone-sized frame (390×844).
export function PhonePreview() {
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  if (window.self !== window.top) return null; // not inside its own frame

  const src = loc.pathname + loc.search + loc.hash;
  return (
    <>
      <button className="pp-fab" onClick={() => setOpen(!open)} aria-label="iPhone preview" title="iPhone preview">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <rect x="6" y="2.5" width="12" height="19" rx="3" />
          <path d="M10.5 18.5h3" />
        </svg>
      </button>
      {open ? (
        <div className="pp-wrap">
          <div className="pp-bar">
            <span>iPhone · 390 × 844</span>
            <button onClick={() => setKey(key + 1)}>Reload</button>
            <button onClick={() => setOpen(false)}>Close</button>
          </div>
          <div className="pp-phone">
            <div className="pp-island" />
            <iframe key={key + src} src={src} title="iPhone preview" />
          </div>
        </div>
      ) : null}
    </>
  );
}
