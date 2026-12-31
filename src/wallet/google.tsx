// "Continue with Google": Privy signs the player in with Google and makes them a
// Solana wallet. The site signs its devnet transactions with that wallet, the same
// way it signs with Phantom or the guest key. The App ID is public by design.
import { PrivyProvider, useLoginWithOAuth, usePrivy } from "@privy-io/react-auth";
import { useCreateWallet, useSignTransaction, useWallets } from "@privy-io/react-auth/solana";
import { createSolanaRpc, createSolanaRpcSubscriptions } from "@solana/kit";
import { PublicKey, Transaction, VersionedTransaction } from "@solana/web3.js";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { RPC_URL as RPC } from "../chain/net";
import type { Signer } from "../chain/store";

const APP_ID = (import.meta.env.VITE_PRIVY_APP_ID as string | undefined) || "cmyavwktl00590hl6c85nb6hg";
const WS = RPC.replace(/^http/, "ws");

export function GoogleLogin({ children }: { children: ReactNode }) {
  return (
    <PrivyProvider
      appId={APP_ID}
      config={{
        loginMethods: ["google"],
        appearance: { theme: "dark", accentColor: "#1fd67a", walletChainType: "solana-only", landingHeader: "Enter the realm", loginMessage: "Sign in with Google. We make your Solana wallet for you." },
        embeddedWallets: { solana: { createOnLogin: "all-users" }, ethereum: { createOnLogin: "off" }, showWalletUIs: false },
        solana: { rpcs: { "solana:devnet": { rpc: createSolanaRpc(RPC), rpcSubscriptions: createSolanaRpcSubscriptions(WS) } } },
      }}
    >
      {children}
    </PrivyProvider>
  );
}

const toBytes = (tx: Transaction | VersionedTransaction) =>
  tx instanceof VersionedTransaction ? tx.serialize() : tx.serialize({ requireAllSignatures: false, verifySignatures: false });

export function useGoogleWallet() {
  const { ready, authenticated, user, logout } = usePrivy();
  const { ready: walletsReady, wallets } = useWallets();
  const { signTransaction } = useSignTransaction();
  const { createWallet } = useCreateWallet();
  const wallet = authenticated ? wallets.find((w) => (w.standardWallet?.name ?? "").toLowerCase().includes("privy")) ?? wallets[0] : undefined;
  const address = wallet?.address;
  const walletRef = useRef(wallet);
  walletRef.current = wallet;
  const [error, setError] = useState<string | null>(null);

  // Signed in but no Solana wallet yet (Privy didn't make one on login): make it now.
  const hasSolana = !!user?.linkedAccounts.some((a) => a.type === "wallet" && "chainType" in a && a.chainType === "solana");
  const creating = useRef(false);
  useEffect(() => {
    if (!ready || !authenticated || !walletsReady || wallet || hasSolana || creating.current) return;
    creating.current = true;
    createWallet()
      .catch(() => setError("Signed in, but your wallet couldn't be created. Please try again."))
      .finally(() => (creating.current = false));
  }, [ready, authenticated, walletsReady, wallet, hasSolana, createWallet]);

  const signer = useMemo<Signer | null>(() => {
    if (!address) return null;
    const sign = async <T extends Transaction | VersionedTransaction>(tx: T): Promise<T> => {
      const w = walletRef.current;
      if (!w) throw new Error("Your Google wallet isn't ready yet. Try again in a moment.");
      const { signedTransaction } = await signTransaction({ transaction: toBytes(tx), wallet: w, chain: "solana:devnet" });
      return (tx instanceof VersionedTransaction ? VersionedTransaction.deserialize(signedTransaction) : Transaction.from(signedTransaction)) as T;
    };
    return {
      publicKey: new PublicKey(address),
      signTransaction: sign,
      signAllTransactions: async <T extends Transaction | VersionedTransaction>(txs: T[]) => {
        const out: T[] = [];
        for (const t of txs) out.push(await sign(t));
        return out;
      },
    } as Signer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  // This hook must stay mounted on every page: when Google sends the player back, it is what
  // finishes the sign-in. (Mounted only inside the sign-in window, the login never completed.)
  const { initOAuth, loading } = useLoginWithOAuth({ onError: () => setError("Google sign-in didn't finish. Please try again.") });
  const signIn = useCallback(async () => {
    setError(null);
    try {
      await initOAuth({ provider: "google" });
    } catch {
      setError("Couldn't reach Google. Check your connection and try again.");
    }
  }, [initOAuth]);
  // Signed in with Google, wallet still on its way.
  const pending = ready && authenticated && !signer && !error;
  return { ready, signer, signIn, signOut: logout, loading, error, pending, debug: `ready=${ready} signedIn=${authenticated} walletsReady=${walletsReady} wallets=${wallets.length} solana=${hasSolana} accounts=${user?.linkedAccounts.map((a) => a.type + ("chainType" in a ? `:${a.chainType}` : "")).join(",") || "-"} err=${error ?? "-"}` };
}

/** Google's "G" on a white tile, for sign-in buttons. */
export function GoogleMark() {
  return (
    <span className="g-ico">
      <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
    </span>
  );
}
