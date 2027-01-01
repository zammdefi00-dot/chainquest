// The campaign: five forward-push levels under neon skies, built from primitives.
// Each level is a long lane along +z (the scenery around it is in neon.js). You push forward, waves of raiders hold
// each section, and an energy gate stays shut until the section is clear.
import * as THREE from 'three';
import { colliders } from './world.js';
import { NEON, buildNeon, hexTexture } from './neon.js';

let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rand() * (b - a);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.3, ...o });
const glow = (hex, k = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function add(g, geo, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
function box(cx, cz, w, d, h = 40) {
  colliders.push({ type: 'box', minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, h });
  return colliders[colliders.length - 1];
}
export const LEVELS = [
  {
    name: 'Docking Bay', brief: 'Raiders took the hangar. Push through to the cargo lift.', len: 150, half: 11,
    neon: NEON.sunset,
    theme: { bg: 0x3a0a5a, fog: 0x6a1460, fogD: 0.0065, sky: 0xe08aff, ground: 0x4a1a4a, hemiI: 1.5, sun: 0xffc0e0, sunI: 1.9, exposure: 1.1, bloom: 0.7, bloomT: 0.8 },
    light: 0xff3aa8, accent: 0xffa03a, crate: [0x8a5a94, 0x6a4a80], props: 'bay',
    waves: [{ at: 4, n: 4 }, { at: 50, n: 6 }, { at: 96, n: 7, heavy: 1 }],
  },
  {
    name: 'Cargo Spine', brief: 'Tight corridors, stacked containers. Watch the gaps.', len: 160, half: 8,
    neon: NEON.midnight,
    theme: { bg: 0x0a1a4a, fog: 0x14306e, fogD: 0.0065, sky: 0x8ac0ff, ground: 0x1a2450, hemiI: 1.5, sun: 0xc8e0ff, sunI: 1.9, exposure: 1.15, bloom: 0.7, bloomT: 0.8 },
    light: 0x2ab8ff, accent: 0x4ac8ff, crate: [0x4a6a9a, 0x3c4c84], props: 'cargo',
    waves: [{ at: 4, n: 5 }, { at: 46, n: 6 }, { at: 88, n: 7 }, { at: 124, n: 6, heavy: 1 }],
  },
  {
    name: 'Mining Deck', brief: 'Rock dust and drill rigs. The raiders dig in here.', len: 165, half: 12,
    neon: NEON.ember,
    theme: { bg: 0x4a0f14, fog: 0x7a2418, fogD: 0.0065, sky: 0xffb08a, ground: 0x4a1e20, hemiI: 1.5, sun: 0xffd0a0, sunI: 1.9, exposure: 1.1, bloom: 0.7, bloomT: 0.8 },
    light: 0xff6a2a, accent: 0xff7a2a, crate: [0x9a6058, 0x7a4448], props: 'mine',
    waves: [{ at: 4, n: 6 }, { at: 48, n: 7, heavy: 1 }, { at: 92, n: 7 }, { at: 130, n: 8, heavy: 1 }],
  },
  {
    name: 'Reactor Ring', brief: 'Cooling towers glow green. Don’t stand still.', len: 170, half: 12,
    neon: NEON.aurora,
    theme: { bg: 0x0a3a34, fog: 0x0f4a48, fogD: 0.0065, sky: 0x8affd0, ground: 0x143c38, hemiI: 1.5, sun: 0xd0ffe8, sunI: 1.9, exposure: 1.1, bloom: 0.7, bloomT: 0.8 },
    light: 0x2affa0, accent: 0x3aff9a, crate: [0x4a8a80, 0x3c6a74], props: 'reactor',
    waves: [{ at: 4, n: 6 }, { at: 46, n: 8, heavy: 1 }, { at: 90, n: 8 }, { at: 132, n: 9, heavy: 2 }],
  },
  {
    name: 'Command Bridge', brief: 'The Warden waits on the bridge. End this.', len: 150, half: 13,
    neon: NEON.eclipse,
    theme: { bg: 0x1a0830, fog: 0x340f4a, fogD: 0.0065, sky: 0xc09aff, ground: 0x2a1440, hemiI: 1.5, sun: 0xffb8d0, sunI: 1.9, exposure: 1.2, bloom: 0.7, bloomT: 0.8 },
    light: 0xa45aff, accent: 0xff3a6a, crate: [0x6a5494, 0x54407c], props: 'bridge',
    waves: [{ at: 4, n: 6 }, { at: 46, n: 8, heavy: 1 }, { at: 92, n: 4, boss: true }],
  },
];

/** Build level i into group g. Returns everything the game needs to run it. */
export function buildLevel(i, g) {
  const L = LEVELS[i];
  seed = 11 + i * 97;
  colliders.length = 0;
  const { len, half } = L;
  const W = half * 2;
  const trimM = std(0x6a6a80, { roughness: 0.4, metalness: 0.15 });
  const lightM = glow(L.light, 1.7);

  const scenery = buildNeon(g, len, half, L.neon);

  // cover: crates, barricades, props per level
  const [crateM, crateM2] = L.crate.map((c) => std(c, { roughness: 0.6, metalness: 0.1 }));
  const crate = (x, z, w = 1.6, h = 1.25, d = 1.2) => {
    const m = add(g, B(w, h, d), rand() < 0.5 ? crateM : crateM2, x, h / 2, z);
    add(g, B(w + 0.02, 0.08, d + 0.02), lightM, x, h * 0.7, z, false);
    box(x, z, w, d, h);
    return m;
  };
  for (const wv of L.waves) {
    for (let k = 0; k < 6; k++) {
      const z = wv.at + 7 + k * 4 + rr(-1, 1);
      const x = rr(-half + 2.2, half - 2.2);
      if (Math.abs(x) < 1.2 && k < 2) continue;
      crate(x, z, rr(1.4, 2.4));
    }
    // a line of low cover the player can use when the section starts
    crate(rr(-3, -1.5), wv.at + 3.5, 2.2);
    crate(rr(1.5, 3), wv.at + 3.5, 2.2);
  }

  const anim = [scenery];
  if (L.props === 'bay') {
    // fuel tanks at the edge
    for (const z of [70, 118]) { add(g, new THREE.CylinderGeometry(1, 1, 3.6, 16), std(0x8a2a7a, { metalness: 0.1 }), half - 2.2, 1.8, z); box(half - 2.2, z, 2, 2, 3.6); }
  } else if (L.props === 'cargo') {
    const cont = [0xb03a8a, 0x2a6ac0, 0x6a4ac0, 0x1e8a9a];
    for (let z = 12; z < len - 10; z += 13) {
      const s = rand() < 0.5 ? -1 : 1;
      const m = std(cont[Math.floor(rand() * 4)], { roughness: 0.55, metalness: 0.1 });
      add(g, B(2.4, 2.6, 5), m, s * (half - 2), 1.3, z);
      for (const y of [0.12, 2.5]) add(g, B(2.44, 0.07, 5.04), lightM, s * (half - 2), y, z, false);
      for (let k = -2; k <= 2; k++) add(g, B(2.5, 2.2, 0.12), m, s * (half - 2), 1.3, z + k);
      box(s * (half - 2), z, 2.4, 5, 2.6);
    }
  } else if (L.props === 'mine') {
    const rock = std(0x8a5044, { roughness: 0.95, metalness: 0, flatShading: true });
    for (let z = 0; z < len; z += 3) for (const s of [-1, 1]) {
      const r = rr(0.8, 1.8);
      add(g, new THREE.DodecahedronGeometry(r, 0), rock, s * (half + 2.2 + rr(0, 7)), rr(0.3, 6), z + rr(-1, 1)).rotation.set(rand() * 3, rand() * 3, 0);
    }
    for (const z of [36, 84, 120]) {
      const rig = new THREE.Group();
      add(rig, B(0.4, 6, 0.4), trimM, -1, 3, 0); add(rig, B(0.4, 6, 0.4), trimM, 1, 3, 0);
      const drill = add(rig, new THREE.ConeGeometry(0.6, 2, 10), std(0xe0a040, { metalness: 0.1 }), 0, 1.4, 0);
      drill.rotation.x = Math.PI;
      rig.position.set(rr(-half + 4, half - 4), 0, z);
      g.add(rig);
      box(rig.position.x, z, 2.6, 1.2, 6);
      anim.push((t) => { drill.rotation.y = t * 6; });
    }
  } else if (L.props === 'reactor') {
    for (const z of [24, 68, 112, 150]) {
      const x = z % 2 ? 0 : rr(-3, 3);
      add(g, new THREE.CylinderGeometry(1.4, 1.6, 8.6, 20), trimM, x, 4.3, z);
      const core = add(g, new THREE.CylinderGeometry(1.62, 1.62, 4, 20, 1, true), glow(0x3aff9a, 2), x, 4.3, z, false);
      box(x, z, 3, 3);
      anim.push((t) => { core.material.color.setRGB(0.01, 0.6 + Math.sin(t * 3 + z) * 0.25, 0.26); });
    }
  } else if (L.props === 'bridge') {
    // consoles around the Warden's arena
    for (const s of [-1, 1]) for (const z of [100, 112, 124]) { add(g, B(2.4, 1, 1.2), trimM, s * 6, 0.5, z); add(g, B(2, 0.05, 0.9), glow(0xb48aff, 2), s * 6, 1.03, z, false); box(s * 6, z, 2.4, 1.2, 1); }
  }

  // energy gates: one after each wave section, shut until that section is clear
  const gates = L.waves.map((wv, k) => {
    const z = k < L.waves.length - 1 ? L.waves[k + 1].at - 2 : len - 6;
    const m = add(g, new THREE.PlaneGeometry(W, 8), new THREE.MeshBasicMaterial({ map: hexTexture(W, 8, L.accent), transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), 0, 4, z, false);
    for (const s of [-1, 1]) add(g, B(0.5, 8.5, 0.5), lightM, s * (half - 0.3), 4.25, z, false);
    return { z, mesh: m, col: box(0, z, W, 0.6), open: false };
  });
  // the exit pad at the end
  const exitZ = len - 2;
  const pad = add(g, new THREE.CylinderGeometry(2.2, 2.2, 0.08, 32), glow(L.accent, 2.4), 0, 0.04, exitZ, false);

  return {
    L, len, half, gates, exitZ,
    spawn: new THREE.Vector3(0, 0, 0.5),
    theme: L.theme,
    openGate(k) {
      const gt = gates[k];
      if (!gt || gt.open) return;
      gt.open = true;
      const at = colliders.indexOf(gt.col);
      if (at >= 0) colliders.splice(at, 1);
    },
    clamp(p) {
      p.x = Math.max(-half + 0.6, Math.min(half - 0.6, p.x));
      p.z = Math.max(-1.5, Math.min(len + 2, p.z));
    },
    update(t, dt) {
      for (const gt of gates) {
        if (gt.open) { gt.mesh.material.opacity = Math.max(0, gt.mesh.material.opacity - dt * 1.2); gt.mesh.visible = gt.mesh.material.opacity > 0.01; }
        else gt.mesh.material.opacity = 0.75 + Math.sin(t * 4) * 0.08;
      }
      pad.material.color.setHex(L.accent).multiplyScalar(2 + Math.sin(t * 3) * 0.8);
      for (const f of anim) f(t);
    },
  };
}
