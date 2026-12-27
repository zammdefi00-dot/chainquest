import { useEffect, useState } from "react";

/** The hashed main script this page was built with, e.g. /assets/index-AbC123.js. */
const current = () => document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.getAttribute("src") ?? "";

/**
 * Phones keep a tab open for days, so after a deploy they can run an old version that misses
 * fixes. Checks for a newer build now and then: coming back to the tab reloads straight away,
 * otherwise a small bar offers the update.
 */
export function Updater() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const mine = current();
    if (!mine) return;
    const check = async (reloadNow: boolean) => {
      try {
        const html = await (await fetch("/", { cache: "no-store" })).text();
        const latest = html.match(/<script[^>]+type="module"[^>]+src="([^"]*\/assets\/[^"]+)"/)?.[1];
        if (!latest || latest === mine) return;
        if (reloadNow) location.reload();
        else setReady(true);
      } catch {
        /* offline: try again later */
      }
    };
    const onVisible = () => document.visibilityState === "visible" && check(true);
    document.addEventListener("visibilitychange", onVisible);
    const id = setInterval(() => check(false), 3 * 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(id);
    };
  }, []);
  if (!ready) return null;
  return (
    <div className="update-bar" role="status">
      <span>A new version of ChainQuest is ready.</span>
      <button className="btn primary" onClick={() => location.reload()}>Refresh</button>
    </div>
  );
}
