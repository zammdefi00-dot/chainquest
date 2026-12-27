// All of ChainQuest's artwork, drawn in code: no image files, every quest gets its own scene.
import { useEffect, useId, useMemo, useRef, type JSX } from "react";
import { I } from "./icons";
import type { Rarity } from "../chain/types";

export const RARITY_COLOR: Record<Rarity, string> = {
  common: "#9aa3a0",
  uncommon: "#1fd67a",
  rare: "#4aa8ff",
  epic: "#9b5cff",
  legendary: "#f2cf7a",
};

/** Small seeded random generator, so the same quest always gets the same art. */
export function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const uid = (s: string) => s.replace(/[^a-zA-Z0-9]/g, "");

/** The ChainQuest mark: a compass star inside a gold ring, linked like a chain. */
/** Christmas hat season: 1 December to 7 January. */
export const festive = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 7);

export function Sigil({ size = 46, className, hat = festive() }: { size?: number; className?: string; hat?: boolean }) {
  const id = uid(useId());
  return (
    <svg viewBox={hat ? "0 -14 64 78" : "0 0 64 64"} width={size} height={hat ? size * (78 / 64) : size} className={className} aria-label="ChainQuest" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dc93" />
          <stop offset="0.5" stopColor="#d9a441" />
          <stop offset="1" stopColor="#7a5a20" />
        </linearGradient>
        <linearGradient id={`e${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8dffc4" />
          <stop offset="0.5" stopColor="#1fd67a" />
          <stop offset="1" stopColor="#0a6b3c" />
        </linearGradient>
        <radialGradient id={`h${id}`}>
          <stop offset="0" stopColor="#1fd67a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#1fd67a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#h${id})`} />
      <circle cx="32" cy="32" r="21" fill="#0b1114" stroke={`url(#g${id})`} strokeWidth="2.4" />
      <circle cx="32" cy="32" r="17" fill="none" stroke="#d9a441" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2 3" />
      {/* compass points */}
      <path d="M32 2 35 24 32 28 29 24Z M32 62 29 40 32 36 35 40Z M2 32 24 29 28 32 24 35Z M62 32 40 35 36 32 40 29Z" fill={`url(#g${id})`} />
      {/* the gem */}
      <path d="M32 19 42 32 32 45 22 32Z" fill={`url(#e${id})`} />
      <path d="M32 19 42 32H22Z" fill="#fff" fillOpacity="0.28" />
      <path d="M32 19v26M22 32h20" stroke="#04140b" strokeOpacity="0.35" strokeWidth="0.8" />
      {hat ? <SantaHat /> : null}
    </svg>
  );
}

/** A Santa hat that sits tilted on top of the sigil's ring. */
function SantaHat() {
  const id = uid(useId());
  return (
    <g className="santa" transform="translate(34 13) rotate(-14)">
      <defs>
        <linearGradient id={`hr${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff5a5f" />
          <stop offset="1" stopColor="#b3141c" />
        </linearGradient>
      </defs>
      {/* the hat body flopping to the right */}
      <path d="M-15 0C-13 -12 -5 -22 6 -24C14 -25 21 -20 24 -12C20 -16 15 -16 12 -13C9 -9 9 -4 10 0Z" fill={`url(#hr${id})`} stroke="#5a0a0e" strokeWidth="0.8" />
      <path d="M-10 -4C-7 -12 -1 -18 6 -20" stroke="#fff" strokeOpacity="0.25" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {/* fur brim */}
      <rect x="-18" y="-3" width="31" height="8" rx="4" fill="#f4f1ea" stroke="#cfc8b8" strokeWidth="0.6" />
      <circle cx="-12" cy="1" r="1.3" fill="#ddd6c6" />
      <circle cx="-3" cy="2" r="1.3" fill="#ddd6c6" />
      <circle cx="6" cy="1" r="1.3" fill="#ddd6c6" />
      {/* pom-pom */}
      <circle className="santa-pom" cx="24" cy="-11" r="4.6" fill="#f4f1ea" stroke="#cfc8b8" strokeWidth="0.6" />
    </g>
  );
}

/** A landscape banner for a quest: sky, moon, ridges, a castle or forest, and a glowing path to the goal. */
export function QuestArt({ seed, rarity, mode, className }: { seed: string; rarity: Rarity; mode: "field" | "online"; className?: string }) {
  const id = uid(useId());
  const c = RARITY_COLOR[rarity];
  const scene = useMemo(() => {
    const r = rng(seed);
    const W = 320, H = 180;
    const ridge = (base: number, amp: number, steps: number) => {
      let d = `M0 ${H}L0 ${base}`;
      for (let i = 1; i <= steps; i++) {
        const x = (W / steps) * i;
        const y = base - r() * amp + (i % 2 ? amp * 0.35 : 0);
        d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      return `${d}L${W} ${H}Z`;
    };
    const stars = Array.from({ length: 34 }, () => ({ x: r() * W, y: r() * 80, s: r() * 1.1 + 0.3, o: r() * 0.7 + 0.2 }));
    const moon = { x: 40 + r() * 240, y: 26 + r() * 26, s: 10 + r() * 9 };
    const far = ridge(92 + r() * 12, 36, 9);
    const mid = ridge(116 + r() * 10, 30, 13);
    const near = ridge(142 + r() * 8, 22, 17);
    const castle = r() > 0.4;
    const cx = 60 + r() * 200;
    const towers = Array.from({ length: 3 + Math.floor(r() * 3) }, (_, i) => ({
      x: cx + (i - 1.5) * (9 + r() * 5),
      h: 22 + r() * 34,
      w: 6 + r() * 5,
    }));
    const pines = Array.from({ length: 26 }, () => ({ x: r() * W, h: 10 + r() * 22, y: 150 + r() * 22 }));
    // path: wandering dots from the bottom to the goal
    const gx = cx + (r() - 0.5) * 50, gy = 96 + r() * 20;
    const pts: [number, number][] = [];
    let px = 30 + r() * 80, py = 178;
    for (let i = 0; i < 9; i++) {
      const t = (i + 1) / 9;
      px = px + (gx - px) * 0.32 + (r() - 0.5) * 26;
      py = 178 - (178 - gy) * t;
      pts.push([px, py]);
    }
    pts[pts.length - 1] = [gx, gy];
    const hue = r();
    return { W, H, stars, moon, far, mid, near, castle, towers, pines, pts, gx, gy, hue };
  }, [seed]);
  const skyTop = scene.hue < 0.5 ? "#0b1326" : "#110c22";
  return (
    <svg viewBox={`0 0 ${scene.W} ${scene.H}`} preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={skyTop} />
          <stop offset="0.65" stopColor="#0a1416" />
          <stop offset="1" stopColor="#06090a" />
        </linearGradient>
        <radialGradient id={`glow${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={c} stopOpacity="0.85" />
          <stop offset="0.35" stopColor={c} stopOpacity="0.25" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`moon${id}`}>
          <stop offset="0" stopColor="#f3f1e6" />
          <stop offset="1" stopColor="#b9c3d6" />
        </radialGradient>
        <linearGradient id={`mist${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c} stopOpacity="0" />
          <stop offset="1" stopColor={c} stopOpacity="0.16" />
        </linearGradient>
      </defs>
      <rect width={scene.W} height={scene.H} fill={`url(#sky${id})`} />
      {scene.stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#dfe7ff" opacity={s.o} />
      ))}
      <circle cx={scene.moon.x} cy={scene.moon.y} r={scene.moon.s * 2.6} fill="#9fb4ff" opacity="0.07" />
      <circle cx={scene.moon.x} cy={scene.moon.y} r={scene.moon.s} fill={`url(#moon${id})`} opacity="0.9" />
      <path d={scene.far} fill="#16202c" />
      <path d={scene.mid} fill="#111a1f" />
      {scene.castle ? (
        <g fill="#0b1215">
          {scene.towers.map((t, i) => (
            <g key={i}>
              <rect x={t.x - t.w / 2} y={128 - t.h} width={t.w} height={t.h + 10} />
              <path d={`M${t.x - t.w / 2 - 2} ${128 - t.h}L${t.x} ${128 - t.h - t.w * 1.6}L${t.x + t.w / 2 + 2} ${128 - t.h}Z`} />
              <rect x={t.x - 1} y={128 - t.h + 6} width="2" height="3" fill={c} opacity="0.7" />
            </g>
          ))}
        </g>
      ) : null}
      <rect y={scene.H * 0.45} width={scene.W} height={scene.H * 0.55} fill={`url(#mist${id})`} />
      <path d={scene.near} fill="#0a1012" />
      <g fill="#070b0c">
        {scene.pines.map((p, i) => (
          <path key={i} d={`M${p.x} ${p.y - p.h}L${p.x + p.h * 0.28} ${p.y}L${p.x - p.h * 0.28} ${p.y}Z`} />
        ))}
      </g>
      {/* the path */}
      <polyline points={scene.pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={c} strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="2 4" />
      {scene.pts.slice(0, -1).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.6} fill={c} opacity={0.5 + i * 0.05} />
      ))}
      <circle cx={scene.gx} cy={scene.gy} r="34" fill={`url(#glow${id})`} />
      <g transform={`translate(${scene.gx} ${scene.gy})`}>
        <path d="M0 -13 7 0 0 13 -7 0Z" fill={c} />
        <path d="M0 -13 7 0H-7Z" fill="#fff" opacity="0.4" />
        {mode === "online" ? <circle r="17" fill="none" stroke={c} strokeOpacity="0.6" strokeDasharray="3 3" /> : null}
      </g>
    </svg>
  );
}

// Crest colours stay inside the two-accent palette: emerald and gold, in light and deep shades.
const CREST_COLORS = ["#1fd67a", "#f2cf7a", "#7dffb8", "#d9a441", "#14b866", "#e9c46e", "#3ef0a0", "#b88a2e"];
const GLYPHS = [
  "M0 -12 9 0 0 12 -9 0Z", // gem
  "M0 -12 3 -3 12 0 3 3 0 12 -3 3 -12 0 -3 -3Z", // star
  "M-9 9 0 -11 9 9 0 4Z", // arrowhead
  "M0 -11a11 11 0 1 0 0.01 0ZM0 -5a5 5 0 1 1 -0.01 0Z", // ring
  "M-10 -6h20L0 12Z", // chevron shield
  "M0 -12 4 -4 12 -4 6 2 8 11 0 6 -8 11 -6 2 -12 -4 -4 -4Z", // pentastar
  "M-8 -12h16v6l-8 4 8 4v10h-16v-10l8 -4 -8 -4Z", // hourglass
  "M0 -12C6 -6 10 -2 10 4a10 8 0 0 1 -20 0C-10 -2 -6 -6 0 -12Z", // flame
];

/** A player's crest: one of 64 combinations of colour and glyph inside a gold frame. */
export function Crest({ n, size = 40, level }: { n: number; size?: number; level?: number }) {
  const id = uid(useId());
  const color = CREST_COLORS[n % 8];
  const glyph = GLYPHS[Math.floor(n / 8) % 8];
  return (
    <svg viewBox="0 0 60 60" width={size} height={size} aria-hidden>
      <defs>
        <radialGradient id={`b${id}`} cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor="#0a0f11" />
        </radialGradient>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dc93" />
          <stop offset="1" stopColor="#7a5a20" />
        </linearGradient>
      </defs>
      <path d="M30 2 54 15v30L30 58 6 45V15Z" fill={`url(#b${id})`} stroke={`url(#f${id})`} strokeWidth="2.2" />
      <g transform="translate(30 30)">
        <path d={glyph} fill={color} fillRule="evenodd" style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
      </g>
      {level != null ? (
        <g transform="translate(30 52)">
          <rect x="-11" y="-7" width="22" height="13" rx="4" fill="#0a0f11" stroke="#d9a441" strokeWidth="1.2" />
          <text y="3.4" textAnchor="middle" fontSize="9" fontWeight="700" fill="#f2cf7a" fontFamily="Inter, sans-serif">
            {level}
          </text>
        </g>
      ) : null}
    </svg>
  );
}

const BADGE_GLYPHS: Record<string, string> = {
  "first-step": "M-4 8c-3 0-4-3-3-6s3-5 4-8c1 3 3 4 3 8 0 3-1 6-4 6zM5 -2c-2 0-3-2-2-4s2-3 3-5c1 2 2 3 2 5s-1 4-3 4z",
  questbound: "M-8 -9h12a3 3 0 0 1 3 3v15h-12a3 3 0 0 1 -3 -3zM-5 -4h9M-5 0h9M-5 4h6",
  keeper: "M-3 3a5 5 0 1 1 3 -3l8 -8 2 2 -2 2 2 2 -2 2 -2 -2 -3 3a5 5 0 0 1 -6 2z",
  maker: "M-9 9 4 -4l3 3L-6 12h-3zM4 -4l3 -3 3 3 -3 3z",
  riddler: "M-4 -5a5 5 0 1 1 7 4.5c-2 1 -3 2 -3 4M0 8v1",
  pathfinder: "M0 -11 8 0 0 11 -8 0Z M0 -11v22",
  crowd: "M-7 -3a3 3 0 1 0 0.01 0M7 -3a3 3 0 1 0 0.01 0M0 -7a3.5 3.5 0 1 0 0.01 0M-12 9c1-4 4-6 7-6M12 9c-1-4-4-6-7-6M-6 10c1-4 3-6 6-6s5 2 6 6",
  "first-blood": "M0 -11C5 -4 8 0 8 4a8 8 0 0 1 -16 0C-8 0 -5 -4 0 -11z",
  "epic-run": "M-10 6 0 -10 10 6M-5 6 0 -2 5 6",
  legend: "M-10 -2 -5 -8 0 -2 5 -8 10 -2 8 8h-16z",
};

/** An achievement badge in a faceted hex frame, coloured by rarity. */
export function Badge({ id: badge, rarity, earned = true }: { id: string; rarity: Rarity; earned?: boolean }) {
  const id = uid(useId());
  const c = RARITY_COLOR[rarity];
  const stroke = badge === "first-step" || badge === "first-blood" ? "none" : c;
  const fill = badge === "first-step" || badge === "first-blood" ? c : "none";
  return (
    <svg viewBox="0 0 72 80" aria-hidden>
      <defs>
        <linearGradient id={`m${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dc93" />
          <stop offset="0.5" stopColor="#c08f35" />
          <stop offset="1" stopColor="#5c4318" />
        </linearGradient>
        <radialGradient id={`c${id}`} cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor={c} stopOpacity="0.5" />
          <stop offset="1" stopColor="#0a0f11" />
        </radialGradient>
      </defs>
      {earned ? <ellipse cx="36" cy="40" rx="30" ry="30" fill={c} opacity="0.12" /> : null}
      <path d="M36 3 66 20v40L36 77 6 60V20Z" fill={`url(#m${id})`} />
      <path d="M36 9 60 23v34L36 71 12 57V23Z" fill={`url(#c${id})`} stroke="#000" strokeOpacity="0.4" />
      <path d="M36 9 60 23 36 37 12 23Z" fill="#fff" opacity="0.05" />
      <g transform="translate(36 40) scale(1.45)">
        <path d={BADGE_GLYPHS[badge] ?? "M0 -10 8 0 0 10 -8 0Z"} fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={earned ? { filter: `drop-shadow(0 0 3px ${c})` } : undefined} />
      </g>
    </svg>
  );
}

/** The reward chest. Open, glowing and animated when there's something to claim. */
export function Chest({ open = true, color = "#1fd67a", className }: { open?: boolean; color?: string; className?: string }) {
  const id = uid(useId());
  // Sparks rising out of the chest: [x offset, delay s, duration s, size]
  const sparks = [
    [-44, 0, 3.2, 1.6], [-24, 1.1, 2.6, 1.2], [-8, 2.2, 3.6, 2], [10, 0.6, 2.9, 1.4], [28, 1.8, 3.3, 1.8],
    [46, 0.3, 2.7, 1.2], [-34, 2.7, 3.1, 1.4], [36, 2.4, 3.8, 1.6], [0, 1.4, 2.4, 1.2], [-52, 1.9, 3.4, 1],
  ];
  const shards: [number, number, number, number][] = [
    [80, 40, 10, -20], [158, 30, 8, 18], [104, 14, 7, -8], [140, 54, 6, 30], [62, 66, 6, -36], [186, 62, 7, 24],
  ];
  return (
    <svg viewBox="0 0 240 200" className={`chest ${open ? "is-open" : ""} ${className ?? ""}`} aria-hidden>
      <defs>
        <radialGradient id={`gl${id}`} cx="0.5" cy="0.45" r="0.5">
          <stop offset="0" stopColor={color} stopOpacity="0.9" />
          <stop offset="0.4" stopColor={color} stopOpacity="0.25" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`wd${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2f2e" />
          <stop offset="1" stopColor="#141817" />
        </linearGradient>
        <linearGradient id={`mt${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9c46e" />
          <stop offset="0.5" stopColor="#a87a2b" />
          <stop offset="1" stopColor="#5a4217" />
        </linearGradient>
        <linearGradient id={`beam${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={color} stopOpacity="0.85" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`ray${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`shine${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`body${id}`}>
          <rect x="46" y="96" width="148" height="76" rx="6" />
        </clipPath>
      </defs>
      {/* platform rings */}
      <ellipse cx="120" cy="178" rx="96" ry="14" fill="#000" opacity="0.6" />
      <ellipse className="ch-ring" cx="120" cy="176" rx="104" ry="18" fill="none" stroke={color} strokeOpacity="0.35" strokeWidth="1.5" />
      <ellipse className="ch-dash" cx="120" cy="176" rx="84" ry="12" fill="none" stroke={color} strokeOpacity="0.3" strokeDasharray="4 6" />
      {open ? <circle className="ch-aura" cx="120" cy="92" r="110" fill={`url(#gl${id})`} /> : null}
      {/* lid, tipped back on its hinge */}
      {open ? (
        <g>
          <g className="ch-lid">
            <path d="M50 96 58 30Q120 8 182 30L190 96Z" fill="#101413" stroke={`url(#mt${id})`} strokeWidth="5" strokeLinejoin="round" />
            <path d="M60 90 66 38Q120 20 174 38L180 90Z" fill={`url(#wd${id})`} opacity="0.9" />
            <path d="M80 96 84 26M160 96 156 26" stroke={`url(#mt${id})`} strokeWidth="6" />
            <path className="ch-gem" d="M104 22l16-10 16 10-16 10z" fill={color} style={{ filter: `drop-shadow(0 0 5px ${color})` }} />
          </g>
          {/* light pouring out, with slow sweeping rays */}
          <path className="ch-beam" d="M58 98 30 0H210L182 98Z" fill={`url(#beam${id})`} />
          <g className="ch-rays">
            <path d="M112 98 96 0h8l12 98Z" fill={`url(#ray${id})`} />
            <path d="M126 98 146 0h7l-21 98Z" fill={`url(#ray${id})`} />
            <path d="M92 98 58 4h6l34 94Z" fill={`url(#ray${id})`} />
          </g>
          <ellipse className="ch-mouth" cx="120" cy="98" rx="72" ry="9" fill={color} style={{ filter: `blur(2px) drop-shadow(0 0 12px ${color})` }} />
          {sparks.map(([dx, delay, dur, r], i) => (
            <circle
              key={i}
              className="ch-spark"
              cx={120 + dx}
              cy="96"
              r={r}
              fill={i % 3 === 0 ? "#fff" : color}
              style={{ animationDelay: `${delay}s`, animationDuration: `${dur}s`, ["--sway" as string]: `${(i % 2 ? 1 : -1) * (4 + (i % 4) * 3)}px` }}
            />
          ))}
        </g>
      ) : (
        <path d="M48 98Q120 52 192 98Z" fill={`url(#wd${id})`} stroke={`url(#mt${id})`} strokeWidth="5" />
      )}
      {/* body */}
      <rect x="46" y="96" width="148" height="76" rx="6" fill={`url(#wd${id})`} stroke={`url(#mt${id})`} strokeWidth="5" />
      <path d="M46 116h148" stroke={`url(#mt${id})`} strokeWidth="4" />
      <path d="M78 96v76M162 96v76" stroke={`url(#mt${id})`} strokeWidth="6" />
      {/* a glint sliding across the metal */}
      <g clipPath={`url(#body${id})`}>
        <rect className="ch-shine" x="0" y="90" width="40" height="90" fill={`url(#shine${id})`} transform="skewX(-20)" />
      </g>
      <g transform="translate(120 128)">
        <path d="M-15 -14h30v26l-15 10-15-10z" fill={`url(#mt${id})`} />
        <path className="ch-gem" d="M0 -9 7 1 0 11 -7 1Z" fill={color} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      </g>
      {open
        ? shards.map(([x, y, s, rot], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}>
              <path
                className="ch-shard"
                d={`M0 ${-s} ${s * 0.6} 0 0 ${s} ${-s * 0.6} 0Z`}
                fill={color}
                style={{ filter: `drop-shadow(0 0 4px ${color})`, animationDelay: `${-i * 0.7}s`, animationDuration: `${3.4 + (i % 3) * 0.8}s` }}
              />
            </g>
          ))
        : null}
    </svg>
  );
}

/** The real chest picture, brought to life: pulsing glow, light flickering out of it, rising sparks, drifting shards. */
export function ChestReal({ className, dim = false }: { className?: string; dim?: boolean }) {
  const sparks = Array.from({ length: 14 }, (_, i) => ({
    x: 34 + ((i * 37) % 26),
    delay: (i * 0.43) % 3,
    dur: 2.4 + ((i * 7) % 10) / 6,
    size: 2 + (i % 3),
    sway: (i % 2 ? 1 : -1) * (8 + (i % 4) * 6),
  }));
  const shards = [
    { x: 16, y: 30, s: 12, d: 0 },
    { x: 82, y: 24, s: 10, d: -1.3 },
    { x: 88, y: 52, s: 8, d: -2.1 },
    { x: 10, y: 58, s: 7, d: -0.7 },
  ];
  return (
    <div className={`chest-real ${dim ? "dim" : ""} ${className ?? ""}`} aria-hidden>
      <div className="cr-glow" />
      <div className="cr-float">
        <img src="/chest.webp" alt="" draggable={false} />
        {!dim ? (
          <>
            <div className="cr-light" />
            {sparks.map((p, i) => (
              <span
                key={i}
                className="cr-spark"
                style={{ left: `${p.x}%`, width: p.size, height: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, ["--sway" as string]: `${p.sway}px` }}
              />
            ))}
            {shards.map((p, i) => (
              <span key={i} className="cr-shard" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s * 1.6, animationDelay: `${p.d}s` }} />
            ))}
          </>
        ) : null}
      </div>
      <div className="cr-ring" />
      {!dim ? <Orbit /> : null}
    </div>
  );
}

/** Solana's logomark in its official gradient. */
export function SolanaMark({ size = 28 }: { size?: number }) {
  const id = uid(useId());
  return (
    <svg viewBox="0 0 397.7 311.7" width={size} height={size * 0.78} aria-label="Solana">
      <defs>
        <linearGradient id={`sol${id}`} x1="360.9" y1="-37.5" x2="141.2" y2="383.3" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#00FFA3" />
          <stop offset="1" stopColor="#DC1FFF" />
        </linearGradient>
      </defs>
      <g fill={`url(#sol${id})`}>
        <path d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7z" />
        <path d="M64.6 3.8C67.1 1.4 70.4 0 73.8 0h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8z" />
        <path d="M333.1 120.1c-2.4-2.4-5.7-3.8-9.2-3.8H6.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h317.4c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z" />
      </g>
    </svg>
  );
}

const ORBIT: { key: string; label: string; big?: boolean }[] = [
  { key: "sol", label: "Solana", big: true },
  { key: "pin", label: "Locations" },
  { key: "qr", label: "QR checkpoints" },
  { key: "key", label: "Riddles" },
  { key: "trophy", label: "Leaderboards" },
  { key: "swords", label: "Arena" },
  { key: "gem", label: "XP" },
];

/** Quest tokens circling the chest on a tilted ellipse: behind it at the back, in front of it at the front. */
function Orbit() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const t0 = performance.now();
    const place = (now: number) => {
      const t = still ? 0 : (now - t0) / 1000;
      refs.current.forEach((el, i) => {
        if (!el) return;
        const a = t * 0.32 + (i / ORBIT.length) * Math.PI * 2;
        const x = Math.cos(a) * 54; // % of width from centre
        const depth = Math.sin(a); // -1 back, +1 front
        const y = depth * 17 + Math.sin(t * 1.6 + i) * 1.6; // % of height, with a little bob
        const scale = 0.72 + (depth + 1) * 0.2;
        el.style.transform = `translate(-50%, -50%) translate(${x}cqw, ${y}cqh) scale(${scale})`;
        el.style.opacity = String(0.5 + (depth + 1) * 0.25);
        el.style.zIndex = depth > 0 ? "3" : "0";
        el.style.filter = depth > 0 ? "none" : `blur(${(-depth * 1.2).toFixed(2)}px)`;
      });
      if (!still) raf = requestAnimationFrame(place);
    };
    raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <>
      {ORBIT.map((o, i) => {
        const Icon = o.key === "sol" ? null : I[o.key as keyof typeof I];
        return (
          <div
            key={o.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={`orb ${o.big ? "big" : ""} ${i % 2 ? "gold" : ""}`}
            title={o.label}
          >
            {Icon ? <Icon /> : <SolanaMark size={30} />}
          </div>
        );
      })}
    </>
  );
}

const EMBLEMS: Record<string, JSX.Element> = {
  // a quill writing on a scroll
  forge: (
    <g>
      <path d="M-15 -8h22a4 4 0 0 1 0 8h-2v14h-20a4 4 0 0 1 0-8h2z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M-9 4h10M-9 9h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".7" />
      <path d="M16 -18c-9 3-15 10-18 20l3 2c6-6 12-12 15-22z" fill="currentColor" />
      <path d="M-2 2l-3 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  // a compass rose over a folded map
  discover: (
    <g>
      <path d="M-17 -10l11-4 12 4 11-4v24l-11 4-12-4-11 4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" opacity=".55" />
      <circle r="10" fill="#0b1114" stroke="currentColor" strokeWidth="2.2" />
      <path d="M0 -8l3 8-3 8-3-8z" fill="currentColor" />
      <path d="M-8 0l8-3 8 3-8 3z" fill="currentColor" opacity=".5" />
    </g>
  ),
  // a key turning in a shield-shaped lock
  prove: (
    <g>
      <path d="M0 -17l13 5v9c0 9-6 15-13 18-7-3-13-9-13-18v-9z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cy="-3" r="4.5" fill="currentColor" />
      <path d="M0 0v9" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M0 5h3.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  // a crown over a laurel
  rise: (
    <g>
      <path d="M-12 2l-3-14 8 6 7-10 7 10 8-6-3 14z" fill="currentColor" />
      <path d="M-12 6h24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M-16 4c0 8 6 13 14 14M16 4c0 8-6 13-14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".6" />
      <path d="M-14 10l-4 1M-11 14l-3 3M14 10l4 1M11 14l3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".6" />
    </g>
  ),
};

/** A medallion for the "how it works" steps: gold hex frame, glowing emerald emblem. */
export function Emblem({ kind }: { kind: keyof typeof EMBLEMS }) {
  const id = uid(useId());
  return (
    <svg viewBox="-40 -44 80 88" className="emblem" aria-hidden>
      <defs>
        <linearGradient id={`ef${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dc93" />
          <stop offset="0.55" stopColor="#c08f35" />
          <stop offset="1" stopColor="#5c4318" />
        </linearGradient>
        <radialGradient id={`ec${id}`} cx="0.5" cy="0.4" r="0.65">
          <stop offset="0" stopColor="#1fd67a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#0a0f11" />
        </radialGradient>
      </defs>
      <circle r="40" fill="#1fd67a" opacity="0.08" className="emblem-halo" />
      <path d="M0 -40 35 -20v40L0 40-35 20v-40Z" fill={`url(#ef${id})`} />
      <path d="M0 -34 29 -17v34L0 34-29 17v-34Z" fill={`url(#ec${id})`} stroke="#000" strokeOpacity=".4" />
      <path d="M0 -34 29 -17 0 0-29 -17Z" fill="#fff" opacity=".05" />
      <g style={{ color: "#1fd67a", filter: "drop-shadow(0 0 4px #1fd67a)" }}>{EMBLEMS[kind]}</g>
    </svg>
  );
}

export type NodeState = "done" | "current" | "locked" | "boss" | "pending";

/** A step marker on the quest path. */
export function PathPin({ state }: { state: NodeState }) {
  const id = uid(useId());
  const c = state === "done" ? "#1fd67a" : state === "current" || state === "boss" ? "#f2cf7a" : state === "pending" ? "#d9a441" : "#5b6662";
  return (
    <svg viewBox="0 0 48 48" aria-hidden>
      <defs>
        <radialGradient id={`p${id}`}>
          <stop offset="0" stopColor={c} stopOpacity="0.45" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </radialGradient>
      </defs>
      {state !== "locked" ? <circle cx="24" cy="24" r="24" fill={`url(#p${id})`} /> : null}
      <path d="M24 6 40 24 24 42 8 24Z" fill="#0b1114" stroke={c} strokeWidth="2.2" />
      {state === "done" ? <path d="m16.5 24.5 5 5 10-11" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /> : null}
      {state === "current" ? <path d="M24 15 31 24 24 33 17 24Z" fill={c} /> : null}
      {state === "boss" ? <path d="M17 29 19 19 24 24 29 19 31 29Z" fill={c} /> : null}
      {state === "pending" ? <circle cx="24" cy="24" r="4" fill={c} /> : null}
      {state === "locked" ? <path d="M19 24h10v7H19zM21 24v-3a3 3 0 0 1 6 0v3" fill="none" stroke={c} strokeWidth="1.8" /> : null}
    </svg>
  );
}

/** A glowing map marker for Leaflet, as an HTML string. */
export function pinHtml(rarity: Rarity): string {
  const c = RARITY_COLOR[rarity];
  return `<svg class="mpin" viewBox="0 0 34 42" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="17" cy="39" rx="7" ry="2.5" fill="#000" opacity=".6"/>
    <circle cx="17" cy="16" r="16" fill="${c}" opacity=".18"/>
    <path d="M17 38C17 38 4 24 4 15a13 13 0 0 1 26 0c0 9-13 23-13 23z" fill="#0b1114" stroke="${c}" stroke-width="2"/>
    <path d="M17 7 23 15 17 23 11 15Z" fill="${c}" style="filter:drop-shadow(0 0 4px ${c})"/>
  </svg>`;
}
