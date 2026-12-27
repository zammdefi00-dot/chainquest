// One-time setup on devnet: creates ChainQuest's database root and its four tables.
// Uses a fresh wallet kept in .secrets/ (never committed), funded from the devnet faucet only.
//   npm run setup:chain
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Keypair, LAMPORTS_PER_SOL, Transaction } from "@solana/web3.js";
import { DB, TABLES, connection, iqlabs, sleep, type TableKey } from "../src/chain/net.ts";

const KEY = ".secrets/deployer.json";

function deployer(): Keypair {
  if (existsSync(KEY)) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(KEY, "utf8"))));
  mkdirSync(".secrets", { recursive: true });
  const k = Keypair.generate();
  writeFileSync(KEY, JSON.stringify(Array.from(k.secretKey)), { mode: 0o600 });
  console.log("New deployer wallet:", k.publicKey.toBase58());
  return k;
}

async function fund(k: Keypair, min = 0.5) {
  const bal = (await connection.getBalance(k.publicKey)) / LAMPORTS_PER_SOL;
  console.log(`Balance: ${bal} SOL`);
  if (bal >= min) return;
  for (let i = 0; i < 4; i++) {
    try {
      const sig = await connection.requestAirdrop(k.publicKey, 1 * LAMPORTS_PER_SOL);
      await connection.confirmTransaction(sig, "confirmed");
      console.log("Airdropped 1 SOL");
      return;
    } catch (err) {
      console.log("Airdrop failed:", String(err).slice(0, 120));
      await sleep(4000);
    }
  }
  throw new Error(`Fund ${k.publicKey.toBase58()} with devnet SOL at https://faucet.solana.com, then run again.`);
}

const seed = (s: string) => iqlabs.utils.toSeedBytes(s);

async function main() {
  const k = deployer();
  await fund(k);
  const pid = iqlabs.contract.PROGRAM_ID;
  const root = iqlabs.contract.getDbRootPda(seed(DB), pid);

  if (!(await connection.getAccountInfo(root))) {
    const builder = iqlabs.contract.createInstructionBuilder(undefined, pid);
    const ix = iqlabs.contract.initializeDbRootInstruction(builder, { db_root: root, signer: k.publicKey }, { db_root_id: seed(DB) });
    const tx = new Transaction().add(ix);
    const sig = await connection.sendTransaction(tx, [k]);
    await connection.confirmTransaction(sig, "confirmed");
    console.log("Database root created:", sig);
  } else {
    console.log("Database root exists:", root.toBase58());
  }

  for (const t of Object.keys(TABLES) as TableKey[]) {
    const { seed: s, name, cols } = TABLES[t];
    const pda = iqlabs.contract.getTablePda(root, seed(s), pid);
    if (await connection.getAccountInfo(pda)) {
      console.log(`Table ${t} exists: ${pda.toBase58()}`);
      continue;
    }
    const sig = await iqlabs.writer.createTable(connection, k, DB, s, name, [...cols], "id", []);
    console.log(`Table ${t} created: ${sig}`);
    await sleep(1500);
  }
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
