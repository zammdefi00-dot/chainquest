// Wallet connection without a framework: any Wallet Standard wallet (Phantom,
// Solflare, Backpack...), Google sign-in (a Privy wallet made for the player),
// plus a guest wallet kept in this browser, so anyone can try a quest without
// installing anything.
import { getWallets } from "@wallet-standard/app";
import { isWalletAdapterCompatibleStandardWallet } from "@solana/wallet-adapter-base";
import { StandardWalletAdapter } from "@solana/wallet-standard-wallet-adapter-base";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, Transaction, VersionedTransaction } from "@solana/web3.js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { connection } from "../chain/net";
import type { Signer } from "../chain/store";
import { useGoogleWallet } from "./google";

export type WalletOption = { name: string; icon: string; adapter: StandardWalletAdapter };

type Ctx = {
  options: WalletOption[];
  address: string | null;
  signer: Signer | null;
  kind: "wallet" | "guest" | "google" | null;
  walletName: string | null;
  connecting: boolean;
  balance: number | null;
  connect: (name: string) => Promise<void>;
  google: { ready: boolean; signIn: () => void; loading: boolean; error: string | null; pending: boolean; debug: string };
  useGuest: () => void;
  disconnect: () => Promise<void>;
  refreshBalance: () => Promise<void>;
  pickerOpen: boolean;
  openPicker: (open: boolean) => void;
};

const WalletCtx = createContext<Ctx | null>(null);
const GUEST_KEY = "cq:guest";
const LAST_KEY = "cq:last-wallet";
/** Players sign in with Google only; the wallet and guest code stays for a later switch back. */
const GOOGLE_ONLY = true;

function guestKeypair(): Keypair {
  const saved = localStorage.getItem(GUEST_KEY);
  if (saved) {
    try {
      return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(saved)));
    } catch {
      // Unreadable key: keep a copy rather than lose it, then start fresh.
      localStorage.setItem(`${GUEST_KEY}:unreadable`, saved);
    }
  }
  const k = Keypair.generate();
  localStorage.setItem(GUEST_KEY, JSON.stringify(Array.from(k.secretKey)));
  return k;
}

function adapterSigner(a: StandardWalletAdapter): Signer {
  if (!a.publicKey || !a.signTransaction) throw new Error("This wallet can't sign transactions.");
  const sign = a.signTransaction.bind(a);
  const signAll = a.signAllTransactions?.bind(a);
  return {
    publicKey: a.publicKey,
    signTransaction: sign,
    signAllTransactions: signAll ?? (async <T extends Transaction | VersionedTransaction>(txs: T[]) => {
      const out: T[] = [];
      for (const t of txs) out.push(await sign(t));
      return out;
    }),
  } as Signer;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<WalletOption[]>([]);
  const [active, setActive] = useState<{ kind: "wallet" | "guest" | "google"; name: string; signer: Signer; adapter?: StandardWalletAdapter } | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const g = useGoogleWallet();
  // Sign-in is Google only: anything that used to open the wallet list now opens the sign-in window.
  const openPicker = useCallback((open: boolean) => setPickerOpen(open), []);

  useEffect(() => {
    const { get, on } = getWallets();
    const seen = new Map<string, WalletOption>();
    const sync = () => {
      for (const w of get()) {
        if (seen.has(w.name) || !isWalletAdapterCompatibleStandardWallet(w)) continue;
        if (!w.chains.some((c) => c.startsWith("solana:"))) continue;
        seen.set(w.name, { name: w.name, icon: w.icon, adapter: new StandardWalletAdapter({ wallet: w }) });
      }
      setOptions([...seen.values()]);
    };
    sync();
    const off = [on("register", sync), on("unregister", sync)];
    return () => off.forEach((f) => f());
  }, []);

  const connect = useCallback(
    async (name: string) => {
      const opt = options.find((o) => o.name === name);
      if (!opt) throw new Error(`${name} isn't installed.`);
      setConnecting(true);
      try {
        await opt.adapter.connect();
        setActive({ kind: "wallet", name, signer: adapterSigner(opt.adapter), adapter: opt.adapter });
        localStorage.setItem(LAST_KEY, name);
        openPicker(false);
      } finally {
        setConnecting(false);
      }
    },
    [options],
  );

  const useGuest = useCallback(() => {
    const k = guestKeypair();
    setActive({ kind: "guest", name: "Guest wallet", signer: k as unknown as Signer });
    localStorage.setItem(LAST_KEY, "guest");
    openPicker(false);
  }, []);

  const disconnect = useCallback(async () => {
    await active?.adapter?.disconnect().catch(() => {});
    if (active?.kind === "google") await g.signOut().catch(() => {});
    setActive(null);
    setBalance(null);
    localStorage.removeItem(LAST_KEY);
  }, [active, g]);

  // If Google sign-in fails on the way back, reopen the sign-in window so the player sees why.
  useEffect(() => {
    if (g.error) setPickerOpen(true);
  }, [g.error]);

  // Google sign-in: once Privy has made the player's wallet, use it.
  const googleSigner = g.signer;
  useEffect(() => {
    if (googleSigner) {
      if (active && active.kind !== "google") return;
      if (active?.signer === googleSigner) return;
      setActive({ kind: "google", name: "Google", signer: googleSigner });
      localStorage.setItem(LAST_KEY, "google");
      openPicker(false);
    } else if (active?.kind === "google") setActive(null);
  }, [googleSigner, active]);

  // Reconnect to the last wallet without a popup when the wallet allows it.
  useEffect(() => {
    if (active) return;
    if (GOOGLE_ONLY) return;
    const last = localStorage.getItem(LAST_KEY);
    if (last === "guest" && localStorage.getItem(GUEST_KEY)) return useGuest();
    const opt = options.find((o) => o.name === last);
    if (!opt) return;
    opt.adapter
      .autoConnect()
      .then(() => {
        if (opt.adapter.publicKey) setActive({ kind: "wallet", name: opt.name, signer: adapterSigner(opt.adapter), adapter: opt.adapter });
      })
      .catch(() => {});
  }, [options, active, useGuest]);

  useEffect(() => {
    const a = active?.adapter;
    if (!a) return;
    const onDisconnect = () => setActive(null);
    const onChange = (pk: PublicKey) => setActive((cur) => (cur ? { ...cur, signer: { ...cur.signer, publicKey: pk } as Signer } : cur));
    a.on("disconnect", onDisconnect);
    a.on("connect", onChange);
    return () => {
      a.off("disconnect", onDisconnect);
      a.off("connect", onChange);
    };
  }, [active?.adapter]);

  const address = active?.signer.publicKey.toBase58() ?? null;
  const refreshBalance = useCallback(async () => {
    if (!address) return;
    try {
      setBalance((await connection.getBalance(new PublicKey(address))) / LAMPORTS_PER_SOL);
    } catch {
      /* keep the last value */
    }
  }, [address]);
  useEffect(() => {
    refreshBalance();
  }, [refreshBalance]);

  const value = useMemo<Ctx>(
    () => ({
      options,
      address,
      signer: active?.signer ?? null,
      kind: active?.kind ?? null,
      walletName: active?.name ?? null,
      connecting,
      balance,
      connect,
      google: { ready: g.ready, signIn: g.signIn, loading: g.loading, error: g.error, pending: g.pending, debug: g.debug },
      useGuest,
      disconnect,
      refreshBalance,
      pickerOpen,
      openPicker,
    }),
    [options, address, active, connecting, balance, connect, g.ready, g.signIn, g.loading, g.error, g.pending, g.debug, useGuest, disconnect, refreshBalance, pickerOpen],
  );
  return <WalletCtx.Provider value={value}>{children}</WalletCtx.Provider>;
}

export function useWallet(): Ctx {
  const c = useContext(WalletCtx);
  if (!c) throw new Error("useWallet outside WalletProvider");
  return c;
}
