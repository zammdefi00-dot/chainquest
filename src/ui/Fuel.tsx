import { useEffect, useRef } from "react";
import { useWallet } from "../wallet/wallet";
import { useToast } from "./kit";

const LOW = 0.005;

/** Quietly tops up a new player's empty devnet wallet so their first answer just works. */
export function Fuel() {
  const w = useWallet();
  const toast = useToast();
  const busy = useRef(false);

  const drip = async (force = false) => {
    if (!w.address || busy.current) return;
    const flag = `cq:fuel:${w.address}`;
    if (!force && sessionStorage.getItem(flag)) return;
    sessionStorage.setItem(flag, "1");
    busy.current = true;
    try {
      const r = await fetch("/api/drip", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: w.address }) });
      const body = (await r.json().catch(() => ({}))) as { ok?: boolean; sig?: string };
      if (body.ok && body.sig) {
        toast("Free devnet SOL added. You're ready to quest.", "ok");
        for (let i = 0; i < 5; i++) {
          await w.refreshBalance();
          await new Promise((res) => setTimeout(res, 1500));
        }
      }
    } catch {
      /* the faucet is a convenience; the manual faucet link still works */
    } finally {
      busy.current = false;
    }
  };

  useEffect(() => {
    if (w.address && w.balance != null && w.balance < LOW) drip();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.address, w.balance]);

  useEffect(() => {
    const onNeed = () => drip(true);
    window.addEventListener("cq:need-fuel", onNeed);
    return () => window.removeEventListener("cq:need-fuel", onNeed);
  });

  return null;
}
