# ChainQuest

Create quests. Complete missions. Leave a record on Solana.

Anyone can forge a quest: riddles, QR checkpoints hidden in the real world, places to reach, photos to prove. Players earn XP, levels, achievements and team glory in Community vs Community arenas. Everything is stored in on-chain tables through the [IQ Labs SDK](https://iqlabs.dev). There is no server and no database.

## How proofs work

- **Riddles and QR codes.** The creator turns each answer into an ed25519 key pair and publishes only the public key. A player who knows the answer derives the same key and signs a claim that names their wallet. Anyone can verify the claim, nobody can reuse it for another wallet, and the answer never goes on-chain.
- **Sealed clues.** The clue after a riddle or QR step is encrypted with that step's answer, using the SDK's password encryption. Reading the chain doesn't let anyone skip ahead.
- **Locations.** The player's GPS position must be inside the step's radius. GPS is self-reported, so pair locations with QR checkpoints when it matters.
- **Photos.** The photo is inscribed as compressed WebP. Only the quest's creator can approve it, which is checked against the wallet that paid for the review row.
- **Scoring.** XP, levels, achievements and leaderboards are recomputed in the client from public rows. Timestamps come from Solana block time.

## Run it

```bash
npm install --legacy-peer-deps
npm run dev           # http://localhost:5181
npm test              # proof and scoring tests
```

One-time devnet setup, which creates the database root and the tables:

```bash
npm run setup:chain   # creates .secrets/deployer.json; fund that address with devnet SOL first
```

## Stack

Vite, React, TypeScript, Leaflet with CARTO dark tiles, Wallet Standard (Phantom, Solflare, Backpack) plus a browser guest wallet, and `@iqlabs-official/solana-sdk`.
