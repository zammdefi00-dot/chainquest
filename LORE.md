# ChainQuest

Don't just drop pins. Create missions that other people must complete.

## How it works

### 1. Quest creation
Anyone can create a quest:
- Visit three hidden locations.
- Solve a sequence of riddles.
- Find a specific object.
- Complete a community challenge.
- Follow clues to discover a secret.

### 2. Quest discovery
Players open ChainQuest and find adventures near them or online.

### 3. Quest completion
Players submit proof:
- Location check-in
- Photo or video
- Answer to a puzzle
- QR code scan
- On-chain transaction or other verifiable action

### 4. Rewards and progression
- XP and reputation
- Collectible achievement NFTs
- Creator-funded rewards
- Seasonal leaderboard positions
- Access to exclusive quests

### 5. Quest creators
Anyone can be a quest creator: communities, influencers, projects and local businesses.

## Where IQ Labs comes in
IQ Labs provides the on-chain foundation:
- `codeIn()`: permanently inscribe quest content and media.
- Database tables: quests, steps, player submissions, leaderboards.
- Encryption: private clues and unrevealed information.
- On-chain records: achievements and completion history.

Location checks, anti-cheat and automatic rewards are not built into inscriptions. The app has to provide them.

## The hook: Community vs Community
- A community runs a 7-day quest.
- 500 players take part, solve puzzles and complete missions.
- Teams compete for points, and the top performers get rewards.
- Every achievement is recorded on-chain.
- Other Solana communities run their own competitions.

ChainQuest is a platform for community engagement, not just another treasure-hunting game.

## MVP
1. Connect a wallet and create a player profile.
2. Create quests with a description, clues and objectives.
3. A discovery page with a map and online quests.
4. Submit proof and track completion.
5. XP, achievements and a leaderboard.
6. On-chain records of quests and achievements.

## Later
- Multiplayer team competitions
- Creator-funded prize pools
- NFT achievement collections
- Token-gated quests
- Recurring seasonal competitions

## Build notes
- **Riddle answers:** store only a salted hash on-chain, never the answer itself, even encrypted. The app hashes the player's guess and compares the two, so nobody can read the answer from the chain.
- **Unrevealed clues:** encrypt each step with a password derived from the previous step's answer. Solving step 1 unlocks step 2, with no server involved.
- **QR checkpoints:** the creator prints a QR code that holds a secret, and the secret works the same way as a riddle answer.
- **Location check-ins:** GPS can be faked. Pair it with a QR code at the spot, or with a photo that the creator reviews.
- **Token-gated quests:** the SDK already has `GateType`, which gates by token or NFT collection.
- **Photo proof:** compress it to WebP before inscribing it, to keep the cost down.
- **Rewards and anti-cheat:** creator approval comes first. Automatic payouts come later.
