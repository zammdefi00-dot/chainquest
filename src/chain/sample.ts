// TEMPORARY sample leaderboard so the board isn't empty before launch.
// Mixed in with the real entries while SAMPLE_BOARD is on. Remove this file (and its
// import in pages/Board.tsx) or set SAMPLE_BOARD = false to switch it off.
export const SAMPLE_BOARD = true;

type SP = { name: string; crest: number; team: string; xp: number; steps: number; quests: number; badges: number };
export const SAMPLE_PLAYERS: SP[] = [
  { name: "Nightjar", crest: 12, team: "Night Owls", xp: 4820, steps: 61, quests: 14, badges: 8 },
  { name: "Ashveil", crest: 41, team: "Iron Lantern", xp: 4115, steps: 55, quests: 12, badges: 7 },
  { name: "Mossback", crest: 7, team: "Night Owls", xp: 3690, steps: 48, quests: 11, badges: 7 },
  { name: "Quillfire", crest: 23, team: "Ember Guild", xp: 3240, steps: 43, quests: 9, badges: 6 },
  { name: "Saltmarsh", crest: 55, team: "Tidecallers", xp: 2875, steps: 39, quests: 8, badges: 5 },
  { name: "Wren", crest: 3, team: "Iron Lantern", xp: 2410, steps: 33, quests: 7, badges: 5 },
  { name: "Cobalt Fox", crest: 30, team: "Ember Guild", xp: 1985, steps: 28, quests: 6, badges: 4 },
  { name: "Thistle", crest: 18, team: "", xp: 1620, steps: 24, quests: 5, badges: 4 },
  { name: "Gravelord", crest: 47, team: "Tidecallers", xp: 1290, steps: 19, quests: 4, badges: 3 },
  { name: "Lumen", crest: 60, team: "Night Owls", xp: 940, steps: 14, quests: 3, badges: 2 },
  { name: "Pebble", crest: 9, team: "", xp: 610, steps: 9, quests: 2, badges: 2 },
  { name: "Driftwood", crest: 36, team: "Iron Lantern", xp: 325, steps: 5, quests: 1, badges: 1 },
];

export const SAMPLE_TEAMS: { name: string; xp: number; members: number }[] = [
  { name: "Night Owls", xp: 9450, members: 18 },
  { name: "Iron Lantern", xp: 6850, members: 14 },
  { name: "Ember Guild", xp: 5225, members: 11 },
  { name: "Tidecallers", xp: 4165, members: 9 },
];

export const SAMPLE_CREATORS: { name: string; crest: number; made: number; playing: number; finishes: number }[] = [
  { name: "The Cartographer", crest: 27, made: 9, playing: 214, finishes: 132 },
  { name: "Old Harbour Co.", crest: 50, made: 5, playing: 160, finishes: 97 },
  { name: "Riddlewright", crest: 14, made: 7, playing: 121, finishes: 64 },
  { name: "Night Owls", crest: 12, made: 3, playing: 88, finishes: 41 },
  { name: "Ashveil", crest: 41, made: 2, playing: 39, finishes: 17 },
];
