// ChainQuest moved from chainquest-wheat.vercel.app to iqchainquest.tech. A browser keeps its
// storage per address, so a guest wallet (and remembered answers) made on the old address would
// be missing on the new one. The old address hands them over in the URL fragment, which is never
// sent to any server, and the new address stores them and wipes the fragment at once.
const OLD_HOST = "chainquest-wheat.vercel.app";
const HOME = "https://iqchainquest.tech";
const TABLE_CACHE = /^cq:chainquest-v1:/; // big, and re-read from the snapshot anyway
const MARK = "#cq-move=";

const encode = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const decode = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

/** Returns true when the page is leaving for the new address and shouldn't render. */
export function moveHome(): boolean {
  if (location.hostname === OLD_HOST) {
    const carry: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith("cq:") && !TABLE_CACHE.test(k)) carry[k] = localStorage.getItem(k) ?? "";
    }
    const hash = Object.keys(carry).length ? MARK + encodeURIComponent(encode(JSON.stringify(carry))) : location.hash;
    location.replace(HOME + location.pathname + location.search + hash);
    return true;
  }
  if (location.hash.startsWith(MARK)) {
    // Only accept a hand-over that really came from the old address, so a crafted link
    // can't swap someone's wallet for one the link's author controls.
    if (document.referrer.startsWith(`https://${OLD_HOST}`)) {
      try {
        const carry = JSON.parse(decode(decodeURIComponent(location.hash.slice(MARK.length)))) as Record<string, unknown>;
        for (const [k, v] of Object.entries(carry)) {
          if (!k.startsWith("cq:") || typeof v !== "string") continue;
          const had = localStorage.getItem(k);
          if (k === "cq:guest" && had && had !== v) localStorage.setItem("cq:guest:before-move", had);
          localStorage.setItem(k, v);
        }
      } catch {
        /* unreadable hand-over: start fresh */
      }
    }
    history.replaceState(null, "", location.pathname + location.search);
  }
  return false;
}
