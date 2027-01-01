// Neon Raid (ChainQuest Arcade): a forward-push third-person shooter. Pick an operator, pick a level,
// and fight up a neon lane. The camera orbits your operator: look around with the
// mouse, a drag or the right stick, and you move the way you look.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { colliders } from './world.js';
import { LEVELS, buildLevel } from './levels.js';
import { makeSoldier, animateSoldier, flashMuzzle } from './actors.js';
import { HUD } from './hud.js';
import { Sfx } from './sfx.js';

const $ = (s) => document.querySelector(s);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerpAngle = (a, b, k) => { let d = (b - a + Math.PI) % TAU; if (d < 0) d += TAU; return a + (d - Math.PI) * k; };
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

// ---------------- operators (original characters) ----------------
// shirt = undersuit, plate = main armour, trim = second colour
const suit = (o) => ({ shirt: 0x23252e, ...o });
export const OPERATORS = [
  { id: 'nova', name: 'Nova Reyes', role: 'Vanguard', blurb: 'Balanced and steady. Carries an extra grenade.', hp: 240, speed: 1, armor: 1, bombs: 4, gun: 0,
    look: suit({ plate: 0xe4e6ee, trim: 0xe8861e, helmC: 0xf0f1f6, visor: 0xffb52a, accent: 0xffa02a, helm: 'dome' }) },
  { id: 'kade', name: 'Kade Mercer', role: 'Breacher', blurb: 'Starts with the shotgun. Tough up close.', hp: 290, speed: 0.95, armor: 0.85, bombs: 3, gun: 1,
    look: suit({ plate: 0xc02a30, trim: 0x3a3d48, helmC: 0xc02a30, visor: 0xff7a2a, accent: 0xff5a2a, helm: 'goggle', bulk: 1.08 }) },
  { id: 'juno', name: 'Juno Park', role: 'Scout', blurb: 'The fastest operator. Rolls cost less.', hp: 210, speed: 1.18, armor: 1, bombs: 3, gun: 0, rollCost: 16,
    look: suit({ plate: 0xf2f4f8, trim: 0x2a68e8, helmC: 0x2a68e8, visor: 0x3ae0ff, accent: 0x3ac8ff, helm: 'crest', bulk: 0.96 }) },
  { id: 'ivy', name: 'Ivy Sato', role: 'Marksman', blurb: 'Starts with the DMR. Headshots hit harder.', hp: 220, speed: 1.02, armor: 1, bombs: 3, gun: 2, head: 2.6,
    look: suit({ shirt: 0x17181f, plate: 0x343644, trim: 0xd02a6a, helmC: 0x343644, visor: 0xff2a7a, accent: 0xff2a7a, helm: 'visor', bulk: 0.96 }) },
  { id: 'silas', name: 'Silas Okoro', role: 'Heavy', blurb: 'Huge armour, slower feet. Shrugs off hits.', hp: 340, speed: 0.88, armor: 0.7, bombs: 3, gun: 0,
    look: suit({ plate: 0x6f8048, trim: 0x3c4630, helmC: 0x6f8048, visor: 0xffa02a, accent: 0xffa02a, helm: 'dome', mantle: 0xb89660, bulk: 1.18 }) },
  { id: 'wren', name: 'Wren Adeyemi', role: 'Medic', blurb: 'Heals fast between fights.', hp: 230, speed: 1.05, armor: 0.95, bombs: 3, gun: 0, regen: 22,
    look: suit({ plate: 0xd4dce6, trim: 0x18a878, helmC: 0xd4dce6, visor: 0x4affa0, accent: 0x4affa0, helm: 'dome' }) },
];

const WEAPONS = [
  { id: 'rifle', name: 'AR-7 Assault Rifle', tag: 'AR', rate: 0.1, speed: 150, dmg: [14, 20], spread: 0.012, count: 1, clip: 30, reloadT: 1.3, color: 0xffc070, pierce: false },
  { id: 'shotgun', name: 'M-12 Shotgun', tag: 'SG', rate: 0.7, speed: 120, dmg: [10, 14], spread: 0.07, count: 7, clip: 8, reloadT: 1.6, color: 0xffa050, pierce: false },
  { id: 'dmr', name: 'DMR-9 Marksman', tag: 'DMR', rate: 0.4, speed: 220, dmg: [62, 84], spread: 0.002, count: 1, clip: 10, reloadT: 1.7, color: 0xffe2a0, pierce: true },
];

// ---------------- renderer ----------------
const MOBILE = matchMedia('(pointer: coarse)').matches;
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MOBILE, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.RAID_RECORD });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.25 : 1.75));
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); window.raidError?.('The graphics reset (low memory). Tap Reload to try again.'); });
const view = () => window.raidView?.() ?? { rot: false, w: innerWidth, h: innerHeight, rect: { left: 0, top: 0, right: innerWidth } };
const toApp = (cx, cy) => { const v = view(), r = v.rect; return v.rot ? { x: cy - r.top, y: r.right - cx } : { x: cx - r.left, y: cy - r.top }; };
const V0 = window.raidLayout?.() ?? view();
renderer.setSize(V0.w, V0.h, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0);
scene.fog = new THREE.FogExp2(0, 0.02);
const camera = new THREE.PerspectiveCamera(58, V0.w / V0.h, 0.1, 600);
const hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 30, bottom: -20, near: 1, far: 120 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
const boomLight = new THREE.PointLight(0xffa050, 0, 18, 1.4);
const muzzleLight = new THREE.PointLight(0xffb060, 0, 9, 1.6);
scene.add(hemi, sun, sun.target, boomLight, muzzleLight);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(V0.w / (MOBILE ? 2 : 1), V0.h / (MOBILE ? 2 : 1)), 0.7, 0.55, 0.7);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const hud = new HUD(camera);

// ---------------- state ----------------
let opIdx = clamp(+(store.get('raid.op') ?? 0) || 0, 0, OPERATORS.length - 1);
let unlocked = clamp(+(store.get('raid.unlocked') ?? 1) || 1, 1, LEVELS.length);
let stars = (() => { try { return JSON.parse(store.get('raid.stars') || '[]'); } catch { return []; } })();
let player = null;
const P = {
  pos: new THREE.Vector3(), move: new THREE.Vector3(), face: 0, speed: 0, dir: 0,
  hp: 240, maxHp: 240, ki: 100, maxKi: 100, dashCost: 25, bombs: 3, maxBombs: 3, bombT: 0, weapon: 0, ammo: WEAPONS.map((w) => w.clip),
  reload: 0, cooldown: 0, roll: 0, rollDir: new THREE.Vector3(), kills: 0, heads: 0, deaths: 0, shots: 0, hits: 0, score: 0,
  hurt: 0, lastHit: 0, down: 0, bloom: 0, time: 0, streak: 0, streakT: 0, checkpoint: 0,
};
const op = () => OPERATORS[opIdx];
function setOperator(i) {
  opIdx = i;
  store.set('raid.op', i);
  if (player) scene.remove(player.group);
  player = makeSoldier(op().look);
  player.setGun(WEAPONS[op().gun].id);
  scene.add(player.group);
}

// ---------------- where the player looks ----------------
// yaw 0 looks up the lane (+z); screen right is then -x.
const LOOK = { yaw: 0, pitch: -0.09, goal: null, backT: 0, run: null, dist: 5 };
const lookDir = (o = new THREE.Vector3()) => o.set(Math.sin(LOOK.yaw), 0, Math.cos(LOOK.yaw));
const lookRight = (o = new THREE.Vector3()) => o.set(-Math.cos(LOOK.yaw), 0, Math.sin(LOOK.yaw));
function turnLook(dx, dy) {
  LOOK.yaw -= dx;
  LOOK.pitch = clamp(LOOK.pitch - dy, -0.6, 0.4);
  if (Math.abs(dx) > 0.004) LOOK.goal = null; // your own hand wins over an automatic turn
}
function resetLook() { Object.assign(LOOK, { yaw: 0, pitch: -0.09, goal: null, backT: 0, run: null }); }
/** Swing the camera round to face the other way. */
function turnAround() { if (live() && P.down <= 0) LOOK.goal = (LOOK.goal ?? LOOK.yaw) + Math.PI; }

// ---------------- collisions ----------------
let world = null, worldGroup = null, levelIdx = 0;
function blocked(x, z, y = 1) {
  for (const c of colliders) {
    if (y > c.h) continue;
    if (c.type === 'circle' ? (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r : x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ) return true;
  }
  return false;
}
function resolve(p, r) {
  for (const c of colliders) {
    const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
    else {
      const pen = [p.x - c.minX, c.maxX - p.x, p.z - c.minZ, c.maxZ - p.z], i = pen.indexOf(Math.min(...pen));
      if (i === 0) p.x = c.minX - r; else if (i === 1) p.x = c.maxX + r; else if (i === 2) p.z = c.minZ - r; else p.z = c.maxZ + r;
    }
  }
  world.clamp(p);
}
function lineOfSight(a, b, y = 1.3) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d);
  for (let i = 1; i < n; i++) if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, y)) return false;
  return true;
}

// ---------------- particles ----------------
const parts = [], partGeo = new THREE.SphereGeometry(1, 6, 4);
function burst(p, n, color, o = {}) {
  const { speed = 4, size = 0.12, life = 0.6, up = 2, gravity = -6, ring = false, glow = 2.5 } = o;
  for (let i = 0; i < n; i++) {
    let q = parts.find((q) => !q.alive);
    if (!q) {
      if (parts.length > 500) return;
      q = { mesh: new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })), vel: new THREE.Vector3() };
      scene.add(q.mesh);
      parts.push(q);
    }
    q.alive = q.mesh.visible = true;
    q.mesh.material.color.setHex(color).multiplyScalar(glow);
    const a = ring ? (i / n) * TAU : Math.random() * TAU, s = ring ? speed : speed * (0.3 + Math.random() * 0.7);
    q.vel.set(Math.sin(a) * s, up * (ring ? 0.15 : 0.4 + Math.random()), Math.cos(a) * s);
    q.mesh.position.copy(p);
    q.size = size * (0.6 + Math.random() * 0.8);
    q.life = q.max = life * (0.6 + Math.random() * 0.6);
    q.g = gravity;
  }
}
function updateParticles(dt) {
  for (const q of parts) {
    if (!q.alive) continue;
    if ((q.life -= dt) <= 0) { q.alive = q.mesh.visible = false; continue; }
    q.vel.y += q.g * dt;
    q.vel.multiplyScalar(Math.exp(-dt * 1.5));
    q.mesh.position.addScaledVector(q.vel, dt);
    if (q.mesh.position.y < 0.03) { q.mesh.position.y = 0.03; q.vel.y *= -0.3; }
    const k = q.life / q.max;
    q.mesh.scale.setScalar(Math.max(0.001, q.size * k));
    q.mesh.material.opacity = k;
  }
}

// ---------------- raiders (enemies) ----------------
const enemies = [];
function makeEnemy(kind) {
  const s = makeSoldier(kind === 'grunt' ? 'hostile' : 'heavy');
  const scale = kind === 'boss' ? 2.1 : kind === 'heavy' ? 1.35 : 1;
  s.group.scale.setScalar(scale);
  s.group.visible = false;
  scene.add(s.group);
  const e = { s, kind, scale, pos: new THREE.Vector3(), vel: new THREE.Vector3(), knock: new THREE.Vector3(), slot: new THREE.Vector3(),
    radius: 0.5 * scale, height: 1.8 * scale, chest: 1.3 * scale, maxHp: 1, hp: 0, speed: 3.4, dmg: 7, burstN: 3,
    state: 'off', t: 0, fireT: 2, burst: 0, strafe: 1, strafeT: 0, flash: 0, wave: -1, sees: false, losT: 0, volleyT: 6 };
  enemies.push(e);
  return e;
}
for (let i = 0; i < 14; i++) makeEnemy('grunt');
for (let i = 0; i < 3; i++) makeEnemy('heavy');
const boss = makeEnemy('boss');
const alive = (e) => e.state === 'alive';
function spawnEnemy(kind, wave, x, z) {
  const e = enemies.find((e) => e.kind === kind && e.state === 'off');
  if (!e) return;
  const lv = levelIdx;
  e.maxHp = (kind === 'boss' ? 3200 : kind === 'heavy' ? 420 : 70) * (1 + lv * 0.14);
  e.hp = e.maxHp;
  e.dmg = (kind === 'boss' ? 13 : kind === 'heavy' ? 10 : 6) * (1 + lv * 0.1);
  e.speed = kind === 'boss' ? 2 : kind === 'heavy' ? 2.6 : 3.6;
  e.burstN = kind === 'boss' ? 6 : kind === 'heavy' ? 5 : 3;
  e.wave = wave;
  e.maxZ = world.gates[wave].z - 1.3; // raiders stay on the near side of their section's gate
  e.slot.set(x, 0, Math.min(z, e.maxZ));
  e.pos.set(clamp(x + (Math.random() - 0.5) * 4, -world.half + 1, world.half - 1), 0, Math.min(e.maxZ, z + 9 + Math.random() * 4));
  e.blindT = 0;
  e.vel.set(0, 0, 0);
  e.knock.set(0, 0, 0);
  e.state = 'alive';
  e.fireT = 1.2 + Math.random() * 1.6;
  e.burst = 0;
  e.volleyT = 5;
  e.s.group.visible = true;
  e.s.group.scale.setScalar(e.scale);
  e.s.group.rotation.set(0, Math.PI, 0);
  e.s.group.position.copy(e.pos);
}
function hit(e, amount, dir, at, head = false) {
  const crit = !head && Math.random() < 0.1;
  const dmg = Math.round(amount * (head ? op().head ?? 2 : crit ? 1.6 : 1));
  e.hp -= dmg;
  e.flash = 0.1;
  e.knock.addScaledVector(dir.clone().setY(0).normalize(), e.kind === 'grunt' ? 2 : 0.4);
  P.hits++;
  hud.pop(at, String(dmg), head ? 'head' : crit ? 'crit' : '');
  if (head) { Sfx.head(); } else Sfx.hit();
  if (e.hp <= 0) killEnemy(e, head);
  else hud.marker('hit');
  burst(at, 7, 0x8a1010, { speed: 2, size: 0.06, life: 0.4, glow: 1 });
}
function killEnemy(e, head) {
  e.state = 'dying';
  e.t = 0;
  hud.marker('kill');
  const at = new THREE.Vector3(e.pos.x, e.chest, e.pos.z);
  burst(at, e.kind === 'grunt' ? 26 : 60, 0xff6a2a, { speed: 5.5, size: 0.1, life: 0.6, up: 4 });
  burst(at, e.kind === 'grunt' ? 14 : 40, 0x6a6a74, { speed: 3, size: 0.25, life: 1, up: 2, gravity: -2, glow: 0.8 });
  hud.pop(new THREE.Vector3(e.pos.x, e.height + 0.3, e.pos.z), head ? 'HEADSHOT' : 'KILL', 'kill');
  Sfx.kill();
  P.kills++;
  if (head) P.heads++;
  P.score += (e.kind === 'boss' ? 5000 : e.kind === 'heavy' ? 500 : 100) * (head ? 2 : 1);
  P.streak = P.streakT > 0 ? P.streak + 1 : 1;
  P.streakT = 3.5;
  if (P.streak >= 2) hud.toast(['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL'][Math.min(P.streak, 4)] || `${P.streak}x KILL STREAK`, 'quest');
  if (e.kind !== 'grunt') { shake = Math.max(shake, e.kind === 'boss' ? 1 : 0.4); hud.toast(e.kind === 'boss' ? 'THE WARDEN IS DOWN' : 'Heavy down!', 'quest'); }
  if (e.kind === 'boss') for (let i = 0; i < 6; i++) setTimeout(() => explode(e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)), true), i * 180);
}
const tA = new THREE.Vector3(), tB = new THREE.Vector3();
function updateEnemies(dt, t) {
  for (const e of enemies) {
    const g = e.s.group;
    if (e.state === 'off') continue;
    if (e.state === 'dying') {
      e.t += dt;
      const k = Math.min(1, e.t / 0.5);
      g.rotation.x = -k * 1.4;
      g.position.y = -k * 0.2;
      if (e.t >= 1.4) { e.state = 'off'; g.visible = false; g.rotation.x = 0; g.position.y = 0; }
      continue;
    }
    tA.subVectors(P.pos, e.pos).setY(0);
    const d = tA.length();
    if ((e.losT -= dt) <= 0) { e.losT = 0.25; e.sees = P.down <= 0 && d < 48 && lineOfSight(e.pos, P.pos); }
    const want = tB.set(0, 0, 0);
    // never come round behind the player: hold slots ahead of them
    e.slot.z = Math.min(e.maxZ, Math.max(e.slot.z, P.pos.z + 6));
    // can't see the player for a while: pick a new spot with a clear view
    if (!e.sees && (e.blindT += dt) > 3) { e.blindT = 0; e.slot.x = clamp(P.pos.x + (Math.random() - 0.5) * 6, -world.half + 1.5, world.half - 1.5); }
    else if (e.sees) e.blindT = 0;
    const toSlot = new THREE.Vector3(e.slot.x - e.pos.x, 0, e.slot.z - e.pos.z);
    if (toSlot.length() > 0.8) want.copy(toSlot).setLength(e.speed);
    else {
      if ((e.strafeT -= dt) <= 0) { e.strafe = Math.random() < 0.5 ? -1 : 1; e.strafeT = 0.8 + Math.random() * 1.8; }
      want.set(e.strafe * e.speed * (e.kind === 'boss' ? 1.4 : 0.6), 0, 0);
      if (Math.abs(e.pos.x - e.slot.x) > (e.kind === 'boss' ? 6 : 2.2)) e.strafe = Math.sign(e.slot.x - e.pos.x);
    }
    for (const o of enemies) {
      if (o === e || !alive(o)) continue;
      const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, dd = Math.hypot(dx, dz), m = e.radius + o.radius + 0.3;
      if (dd < m && dd > 1e-4) { want.x += (dx / dd) * 2; want.z += (dz / dd) * 2; }
    }
    e.vel.lerp(want, Math.min(1, dt * 4));
    e.pos.addScaledVector(e.vel, dt).addScaledVector(e.knock, dt);
    e.knock.multiplyScalar(Math.exp(-dt * 6));
    resolve(e.pos, e.radius);
    e.pos.z = Math.min(e.pos.z, e.maxZ);
    g.rotation.y = lerpAngle(g.rotation.y, Math.atan2(tA.x, tA.z), Math.min(1, dt * 8));
    g.position.set(e.pos.x, 0, e.pos.z);
    animateSoldier(e.s, dt, e.vel.length(), 0, Math.atan2(e.vel.x, e.vel.z) - g.rotation.y);
    if (e.flash > 0 || e.flashOn) { e.flash = Math.max(0, e.flash - dt); e.flashOn = e.flash > 0; for (const m of e.s.mats) m.emissiveIntensity = e.flash * 8; }
    if (e.sees && P.down <= 0 && d < 46) {
      if ((e.fireT -= dt) <= 0) {
        if (e.burst > 0) { enemyShoot(e, d); e.burst--; e.fireT = e.kind === 'boss' ? 0.12 : 0.18; }
        else { e.burst = e.burstN; e.fireT = (e.kind === 'boss' ? 1.2 : 1.5) + Math.random() * 1.5; }
      }
    }
    if (e.kind === 'boss' && (e.volleyT -= dt) <= 0) {
      e.volleyT = 5.5;
      for (let k = -2; k <= 2; k++) { const from = e.s.gun.muzzle.getWorldPosition(new THREE.Vector3()); const dir = tA.clone().normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), k * 0.16).setY(0.02); const b = enemyBullets.spawn(from, dir.multiplyScalar(18), 0xff3aff, 0.4, 0.3); b.dmg = e.dmg * 1.6; }
      hud.toast('Incoming volley: roll!', 'bad');
      Sfx.enemyShot(d);
    }
  }
}

// ---------------- bullets ----------------
const tracerGeo = new THREE.BoxGeometry(1, 1, 1), orbGeo = new THREE.SphereGeometry(1, 12, 8);
function makeTracerPool(geo = tracerGeo) {
  const pool = [];
  return {
    pool,
    spawn(origin, vel, color, len, thick = 0.028) {
      let b = pool.find((b) => !b.alive);
      if (!b) { b = { mesh: new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false })), prev: new THREE.Vector3(), hit: new Set() }; scene.add(b.mesh); pool.push(b); }
      b.mesh.material.color.setHex(color).multiplyScalar(3);
      b.mesh.scale.set(thick, thick, len);
      b.mesh.position.copy(origin);
      b.prev.copy(origin);
      b.mesh.lookAt(origin.clone().add(vel));
      b.mesh.visible = b.alive = true;
      b.vel = vel;
      b.life = 1.4;
      b.hit.clear();
      return b;
    },
    kill(b) { b.alive = b.mesh.visible = false; },
  };
}
const bullets = makeTracerPool(), enemyBullets = makeTracerPool(orbGeo);
function segCyl(a, b, cx, cz, r, y0, y1) {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-6;
  const t = clamp(((cx - a.x) * dx + (cz - a.z) * dz) / L2, 0, 1);
  const px = a.x + dx * t, pz = a.z + dz * t, py = a.y + (b.y - a.y) * t;
  if ((px - cx) ** 2 + (pz - cz) ** 2 > r * r || py < y0 || py > y1) return -1;
  return py;
}
function impact(p) {
  burst(p, 5, 0xffb050, { speed: 3, size: 0.05, life: 0.25 });
  burst(p, 3, 0x9a948a, { speed: 1, size: 0.12, life: 0.5, up: 1.5, gravity: -1, glow: 0.9 });
}
function updateBullets(dt) {
  for (const b of bullets.pool) {
    if (!b.alive) continue;
    b.life -= dt;
    b.prev.copy(b.mesh.position);
    const p = b.mesh.position.addScaledVector(b.vel, dt);
    let dead = b.life <= 0;
    if (!dead && p.y <= 0.02) { p.y = 0.02; impact(p); dead = true; }
    if (!dead) for (let k = 0.5; k <= 1; k += 0.5) { const q = tA.lerpVectors(b.prev, p, k); if (blocked(q.x, q.z, q.y)) { impact(q.clone()); dead = true; break; } }
    if (!dead) for (const e of enemies) {
      if (!alive(e) || b.hit.has(e)) continue;
      const y = segCyl(b.prev, p, e.pos.x, e.pos.z, e.radius * 1.25, 0.05, e.height);
      if (y < 0) continue;
      b.hit.add(e);
      const [lo, hi] = b.w.dmg;
      hit(e, lo + Math.random() * (hi - lo), b.vel, new THREE.Vector3(e.pos.x, y, e.pos.z), y > e.height * 0.84);
      if (!b.w.pierce) { dead = true; break; }
    }
    if (dead) bullets.kill(b);
  }
  for (const b of enemyBullets.pool) {
    if (!b.alive) continue;
    b.life -= dt;
    b.prev.copy(b.mesh.position);
    const p = b.mesh.position.addScaledVector(b.vel, dt);
    let dead = b.life <= 0 || p.y <= 0.02 || blocked(p.x, p.z, p.y);
    if (!dead && P.down <= 0) {
      const y = segCyl(b.prev, p, P.pos.x, P.pos.z, 0.42, 0.05, 1.8);
      if (y >= 0) { dead = true; if (P.roll <= 0 && !godMode) damagePlayer(b.dmg); }
      else if (segCyl(b.prev, p, P.pos.x, P.pos.z, 1.6, 0, 3) >= 0) Sfx.whiz();
    }
    if (dead) enemyBullets.kill(b);
  }
}
function enemyShoot(e, d) {
  const from = e.s.gun.muzzle.getWorldPosition(new THREE.Vector3());
  const spread = 0.35 + d * 0.03;
  const to = P.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, 1.1 + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread));
  const b = enemyBullets.spawn(from, to.sub(from).normalize().multiplyScalar(26), e.kind === 'boss' ? 0xff3aff : 0xff4a3a, 0.2, 0.1);
  b.dmg = e.dmg;
  flashMuzzle(e.s);
  Sfx.enemyShot(d);
}
function damagePlayer(n) {
  P.hp -= n * op().armor;
  P.hurt = Math.min(1, P.hurt + 0.35);
  P.lastHit = 0;
  shake = Math.max(shake, 0.08);
  Sfx.hurt();
  if (P.hp <= 0) goDown();
}
function goDown() {
  P.hp = 0;
  P.down = 2.6;
  P.deaths++;
  firing = mouse.down = false;
  $('#down').hidden = false;
}
function respawn() {
  $('#down').hidden = true;
  P.hp = P.maxHp;
  P.ki = P.maxKi;
  P.pos.set(0, 0, P.checkpoint + 0.5);
  resetLook();
  P.ammo = WEAPONS.map((w) => w.clip);
  for (const b of enemyBullets.pool) enemyBullets.kill(b);
}

// ---------------- aiming ----------------
const aimPoint = new THREE.Vector3(), camDir = new THREE.Vector3();
const mouseNdc = new THREE.Vector2(0, 0); // the crosshair is always in the middle
const ray = new THREE.Raycaster();
let lockTarget = null;
function computeAim() {
  ray.setFromCamera(mouseNdc, camera);
  const o = ray.ray.origin, dir = ray.ray.direction;
  let best = 90;
  const c = new THREE.Vector3();
  for (const e of enemies) {
    if (!alive(e)) continue;
    c.set(e.pos.x, e.chest, e.pos.z).sub(o);
    const tca = c.dot(dir);
    if (tca < LOOK.dist) continue; // ignore anyone between the camera and the player
    const d2 = c.lengthSq() - tca * tca, rr = (0.75 * e.scale) ** 2;
    if (d2 < rr) best = Math.min(best, tca - Math.sqrt(rr - d2));
  }
  for (let t = LOOK.dist + 0.5; t < best; t += 0.5) { const x = o.x + dir.x * t, y = o.y + dir.y * t, z = o.z + dir.z * t; if (y <= 0 || blocked(x, z, y)) { best = t; break; } }
  aimPoint.copy(o).addScaledVector(dir, best);
}
/** Auto-aim: the raider nearest the crosshair (mouse), or the nearest one in view (touch, controller, autopilot). */
function pickTarget() {
  const free = inputMode !== 'mouse' || autopilot;
  let best = null, bestScore = Infinity;
  const fw = lookDir();
  ray.setFromCamera(mouseNdc, camera);
  for (const e of enemies) {
    if (!alive(e)) continue;
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz), facing = (dx * fw.x + dz * fw.z) / Math.max(d, 0.01);
    if (facing < 0.25 || d > 50) continue;
    let score;
    if (free) score = d * (1 + (1 - facing) * 1.5);
    else {
      const c = new THREE.Vector3(e.pos.x, e.chest, e.pos.z).sub(ray.ray.origin), tca = c.dot(ray.ray.direction);
      const off = Math.sqrt(Math.max(0, c.lengthSq() - tca * tca)) / Math.max(1, tca);
      if (off > 0.12) continue;
      score = off * 100 + d * 0.05;
    }
    if (e === lockTarget) score -= 2;
    if (score < bestScore && lineOfSight(P.pos, e.pos)) { bestScore = score; best = e; }
  }
  return best;
}
const leadPoint = (e, from, speed) => { const p = new THREE.Vector3(e.pos.x, e.chest * (autopilot && Math.random() < 0.3 ? 1.32 : 1), e.pos.z); return p.addScaledVector(e.vel, from.distanceTo(p) / speed); };
const muzzlePos = () => player.gun.muzzle.getWorldPosition(new THREE.Vector3());

// ---------------- shooting, grenades, roll, swap ----------------
function fire() {
  const w = WEAPONS[P.weapon];
  if (P.cooldown > 0 || P.reload > 0) return;
  if (P.ammo[P.weapon] <= 0) { Sfx.dry(); reload(); return; }
  P.ammo[P.weapon]--;
  P.shots++;
  P.cooldown = w.rate;
  const origin = muzzlePos();
  const target = lockTarget ? leadPoint(lockTarget, origin, w.speed) : aimPoint.clone();
  const base = target.sub(origin).normalize();
  const spread = w.count > 1 ? w.spread * 0.6 : lockTarget ? 0.0015 : w.spread * 0.35;
  for (let i = 0; i < w.count; i++) {
    const dir = base.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * spread)).normalize();
    bullets.spawn(origin, dir.multiplyScalar(w.speed), w.color, 1.8).w = w;
  }
  flashMuzzle(player);
  muzzleLight.position.copy(origin);
  muzzleLight.intensity = 30;
  P.bloom = Math.min(1, P.bloom + (w.id === 'rifle' ? 0.18 : 0.6));
  burst(origin.clone().addScaledVector(base, -0.55), 1, 0xc9a040, { speed: 1.6, size: 0.035, life: 0.7, up: 3, gravity: -9, glow: 1 });
  Sfx.shot(w.id);
  if (P.ammo[P.weapon] <= 0) reload();
}
function reload() {
  if (P.reload > 0 || P.ammo[P.weapon] === WEAPONS[P.weapon].clip) return;
  P.reload = WEAPONS[P.weapon].reloadT;
  Sfx.reload();
}
function setWeapon(i) {
  if (!live()) return;
  const n = (i + WEAPONS.length) % WEAPONS.length;
  if (n === P.weapon) return;
  P.weapon = n;
  P.reload = 0;
  P.cooldown = 0.25;
  player.setGun(WEAPONS[n].id);
  hud.toast(WEAPONS[n].name);
  Sfx.swap();
}
function roll() {
  if (!live() || P.roll > 0 || P.down > 0) return;
  if (P.ki < P.dashCost) { hud.toast('Out of stamina'); return; }
  P.ki -= P.dashCost;
  P.roll = 0.42;
  if (P.move.lengthSq() > 0.01) P.rollDir.copy(P.move).normalize();
  else lookRight(P.rollDir).multiplyScalar(Math.random() < 0.5 ? -1 : 1);
  Sfx.roll();
}
const nadeGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.13, 10), nadeMat = new THREE.MeshStandardMaterial({ color: 0x4a5a32, roughness: 0.6 });
const thrown = [];
const rings = [0, 1, 2].map(() => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a4a).multiplyScalar(2.5), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  scene.add(m);
  return { m, t: 1 };
});
function throwGrenade() {
  if (!live() || P.down > 0) return;
  if (P.bombs <= 0) { hud.toast('No grenades: they restock over time'); return; }
  const tgt = lockTarget ?? pickTarget();
  const target = tgt ? tgt.pos.clone() : P.pos.clone().addScaledVector(lookDir(), 10);
  const off = target.clone().sub(P.pos).setY(0);
  if (off.length() > 18) off.setLength(18);
  target.copy(P.pos).add(off).setY(0);
  P.bombs--;
  const m = new THREE.Mesh(nadeGeo, nadeMat);
  m.castShadow = true;
  scene.add(m);
  thrown.push({ m, start: muzzlePos(), target, t: 0, dur: 0.55 + off.length() * 0.03 });
  Sfx.pin();
}
function updateGrenades(dt) {
  for (let i = thrown.length - 1; i >= 0; i--) {
    const b = thrown[i];
    b.t += dt;
    const k = Math.min(1, b.t / b.dur);
    b.m.position.lerpVectors(b.start, b.target, k);
    b.m.position.y = THREE.MathUtils.lerp(b.start.y, 0.08, k) + Math.sin(k * Math.PI) * (2 + b.dur * 2);
    b.m.rotation.set(b.t * 12, b.t * 7, 0);
    if (k >= 1) { explode(b.target); scene.remove(b.m); thrown.splice(i, 1); }
  }
  for (const r of rings) {
    if (r.t >= 1) continue;
    r.t += dt / 0.5;
    const k = Math.min(1, r.t);
    r.m.scale.setScalar(0.5 + k * 4.6);
    r.m.material.opacity = 1 - k;
    if (k >= 1) r.m.visible = false;
  }
  boomLight.intensity *= Math.exp(-dt * 7);
  muzzleLight.intensity *= Math.exp(-dt * 30);
}
function explode(p, harmless = false) {
  boomLight.position.set(p.x, 1.2, p.z);
  boomLight.intensity = 120;
  const r = rings.find((r) => r.t >= 1) ?? rings[0];
  r.t = 0;
  r.m.visible = true;
  r.m.position.set(p.x, 0.08, p.z);
  const at = p.clone().setY(0.5);
  burst(at, 40, 0xff8a3a, { speed: 8, size: 0.16, life: 0.7, up: 4 });
  burst(at, 18, 0xffe2a0, { speed: 3, size: 0.26, life: 0.4, up: 2 });
  burst(at, 26, 0x5a5650, { speed: 4, size: 0.3, life: 1.4, up: 3, gravity: -1, glow: 0.8 });
  shake = Math.max(shake, 0.6);
  Sfx.boom();
  if (harmless) return;
  for (const e of enemies) {
    if (!alive(e)) continue;
    const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z);
    if (d < 4.4 + e.radius) hit(e, 110 * (1 - (d / 4.4) * 0.5), e.pos.clone().sub(p), new THREE.Vector3(e.pos.x, 1.4, e.pos.z));
  }
}

// ---------------- levels and waves ----------------
let waves = [];
function setLevel(i) {
  levelIdx = i;
  if (worldGroup) {
    scene.remove(worldGroup);
    worldGroup.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material ?? [])) { m.map?.dispose(); m.dispose(); } });
  }
  worldGroup = new THREE.Group();
  scene.add(worldGroup);
  world = buildLevel(i, worldGroup);
  const th = world.theme;
  scene.background.setHex(th.bg);
  scene.fog.color.setHex(th.fog);
  scene.fog.density = th.fogD;
  hemi.color.setHex(th.sky);
  hemi.groundColor.setHex(th.ground);
  hemi.intensity = th.hemiI;
  sun.color.setHex(th.sun);
  sun.intensity = th.sunI;
  renderer.toneMappingExposure = th.exposure;
  bloom.strength = th.bloom * 0.6;
  bloom.threshold = th.bloomT;
  waves = world.L.waves.map((w) => ({ ...w, started: false, cleared: false, pending: [] }));
  for (const e of enemies) { e.state = 'off'; e.s.group.visible = false; }
  for (const b of bullets.pool) bullets.kill(b);
  for (const b of enemyBullets.pool) enemyBullets.kill(b);
  Object.assign(P, { kills: 0, heads: 0, deaths: 0, shots: 0, hits: 0, score: 0, time: 0, down: 0, roll: 0, reload: 0, checkpoint: 0, streak: 0 });
  P.maxHp = P.hp = op().hp;
  P.dashCost = op().rollCost ?? 25;
  P.maxBombs = P.bombs = op().bombs;
  P.weapon = op().gun;
  P.ammo = WEAPONS.map((w) => w.clip);
  player.setGun(WEAPONS[P.weapon].id);
  P.pos.copy(world.spawn);
  resetLook();
  P.face = 0;
  $('#down').hidden = true;
  hud.setLevel(i, world.L.name, world);
}
function startWave(k) {
  const w = waves[k];
  w.started = true;
  const gate = world.gates[k].z, z0 = w.at + 8, z1 = Math.min(gate - 3, w.at + 24), h = world.half - 1.5;
  const list = [];
  if (w.boss) list.push(['boss', 0, z1 - 4]);
  for (let i = 0; i < (w.heavy ?? 0); i++) list.push(['heavy', (Math.random() - 0.5) * h, z0 + (z1 - z0) * 0.7]);
  for (let i = 0; i < w.n; i++) list.push(['grunt', (Math.random() - 0.5) * 2 * h, z0 + Math.random() * (z1 - z0)]);
  // the first half rushes in now, the rest arrive as reinforcements
  const now = Math.ceil(list.length * 0.55);
  list.slice(0, now).forEach((s) => spawnEnemy(s[0], k, s[1], s[2]));
  w.pending = list.slice(now);
  w.reinforceT = 4;
  hud.banner(w.boss ? 'THE WARDEN' : `Section ${k + 1} of ${waves.length}`, w.boss ? 'Boss fight' : 'Clear the raiders');
  if (w.boss) hud.toast('The Warden has arrived', 'bad');
}
function updateWaves(dt) {
  for (let k = 0; k < waves.length; k++) {
    const w = waves[k];
    if (!w.started) { if (P.pos.z >= w.at && (k === 0 || waves[k - 1].cleared)) startWave(k); continue; }
    if (w.cleared) continue;
    if (w.pending.length && (w.reinforceT -= dt) <= 0) {
      w.pending.splice(0, 3).forEach((s) => spawnEnemy(s[0], k, s[1], s[2]));
      w.reinforceT = 3.5;
      hud.toast('Reinforcements!', 'bad');
    }
    if (!w.pending.length && !enemies.some((e) => e.wave === k && (alive(e)))) {
      w.cleared = true;
      world.openGate(k);
      P.checkpoint = world.gates[k].z - 1;
      Sfx.level();
      hud.toast(k === waves.length - 1 ? 'All clear: reach the exit' : 'Section clear: move up', 'good');
    }
  }
  const all = waves.every((w) => w.cleared);
  if (all && P.pos.z >= world.exitZ - 2.2 && Math.abs(P.pos.x) < 2.6 && mode === 'play') levelComplete();
}
function levelComplete() {
  mode = 'result';
  firing = mouse.down = false;
  releaseMouse();
  const acc = P.shots ? P.hits / P.shots : 0;
  const s = P.deaths === 0 && acc >= 0.35 ? 3 : P.deaths <= 1 ? 2 : 1;
  stars[levelIdx] = Math.max(stars[levelIdx] ?? 0, s);
  store.set('raid.stars', JSON.stringify(stars));
  if (levelIdx + 2 > unlocked && levelIdx + 1 < LEVELS.length) { unlocked = levelIdx + 2; store.set('raid.unlocked', unlocked); }
  Sfx.level();
  const last = levelIdx === LEVELS.length - 1;
  $('#res-title').textContent = last ? 'Station retaken' : 'Level complete';
  $('#res-level').textContent = `Level ${levelIdx + 1} · ${world.L.name}`;
  $('#res-stars').innerHTML = [0, 1, 2].map((i) => `<i class="${i < s ? 'on' : ''}">★</i>`).join('');
  $('#res-stats').innerHTML = [['Kills', P.kills], ['Headshots', P.heads], ['Accuracy', Math.round(acc * 100) + '%'], ['Time', fmtTime(P.time)], ['Downed', P.deaths], ['Score', P.score.toLocaleString()]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  $('#res-next').hidden = last;
  $('#result').hidden = false;
}
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------------- input ----------------
let inputMode = MOBILE ? 'touch' : 'mouse';
const keys = new Set(), mouse = { down: false }, look = { id: null, x: 0, y: 0 }, stick = { x: 0, y: 0 }, pad = { mx: 0, my: 0, lx: 0, ly: 0, fire: false, prev: [] };
let firing = false, autopilot = false, godMode = false;
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  Sfx.init();
  if (!$('#intro').hidden) { dismissIntro(); return; }
  if (mode !== 'play') return;
  switch (e.code) {
    case 'KeyG': case 'KeyQ': throwGrenade(); break;
    case 'Space': e.preventDefault(); roll(); break;
    case 'KeyE': setWeapon(P.weapon + 1); break;
    case 'Digit1': case 'Digit2': case 'Digit3': setWeapon(+e.code.slice(-1) - 1); break;
    case 'KeyR': if (live()) reload(); break;
    case 'KeyC': turnAround(); break;
    case 'Escape': case 'KeyP': if (performance.now() - unlockedAt > 300) togglePause(); break;
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); mouse.down = firing = false; });
// The mouse is captured while you play, so you can keep turning without hitting the
// edge of the screen. Esc gives it back and pauses.
let unlockedAt = -1e9;
const captured = () => document.pointerLockElement === canvas;
function captureMouse() { if (!MOBILE && !captured()) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {} }
function releaseMouse() { if (captured()) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => {
  if (captured()) return;
  unlockedAt = performance.now();
  if (live()) togglePause(true);
});
document.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    inputMode = 'mouse';
    if (live()) turnLook(clamp(e.movementX, -200, 200) * 0.0024, clamp(e.movementY, -200, 200) * 0.002);
  } else if (e.pointerId === look.id) {
    const a = toApp(e.clientX, e.clientY);
    if (live()) turnLook((a.x - look.x) * 0.0065, (a.y - look.y) * 0.004);
    look.x = a.x;
    look.y = a.y;
  }
});
function startLook(e) { const a = toApp(e.clientX, e.clientY); Object.assign(look, { id: e.pointerId, x: a.x, y: a.y }); }
const endLook = (e) => { if (e.pointerId === look.id) look.id = null; };
document.addEventListener('pointerup', endLook);
document.addEventListener('pointercancel', endLook);
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') { inputMode = 'touch'; startLook(e); return; }
  if (e.button !== 0) return;
  mouse.down = true;
  if (live()) captureMouse();
});
// on touch you can hold Shoot and slide the same thumb to turn
$('#b-shoot').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { inputMode = 'touch'; startLook(e); } });
addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) mouse.down = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let wheelAt = 0;
addEventListener('wheel', (e) => { if (performance.now() - wheelAt < 220) return; wheelAt = performance.now(); setWeapon(P.weapon + (e.deltaY > 0 ? 1 : -1)); }, { passive: true });
const stickEl = $('#stick'), knob = stickEl.querySelector('.knob');
let stickId = null;
function moveStick(e) {
  const r = stickEl.getBoundingClientRect(), R = r.width / 2, max = R * 0.62;
  const c = toApp(r.left + R, r.top + R), p = toApp(e.clientX, e.clientY);
  let dx = p.x - c.x, dy = p.y - c.y;
  const l = Math.hypot(dx, dy);
  if (l > max) { dx *= max / l; dy *= max / l; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  stick.x = dx / max;
  stick.y = dy / max;
}
stickEl.addEventListener('pointerdown', (e) => { stickId = e.pointerId; try { stickEl.setPointerCapture(e.pointerId); } catch {} stickEl.classList.add('on'); moveStick(e); });
stickEl.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; stick.x = stick.y = 0; knob.style.transform = ''; stickEl.classList.remove('on'); };
stickEl.addEventListener('pointerup', endStick);
stickEl.addEventListener('pointercancel', endStick);
function button(el, down, up) {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch {} el.classList.add('down'); down(); });
  const end = () => { if (el.classList.contains('down')) { el.classList.remove('down'); up?.(); } };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}
button($('#b-shoot'), () => (firing = true), () => (firing = false));
button($('#b-bomb'), throwGrenade);
button($('#b-dash'), roll);
button($('#b-swap'), () => setWeapon(P.weapon + 1));
function readGamepad() {
  const gp = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
  if (!gp) { pad.mx = pad.my = pad.lx = pad.ly = 0; pad.fire = false; return; }
  const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v), b = (i) => !!gp.buttons[i]?.pressed, edge = (i) => b(i) && !pad.prev[i];
  pad.mx = dz(gp.axes[0] ?? 0);
  pad.my = dz(gp.axes[1] ?? 0);
  pad.lx = dz(gp.axes[2] ?? 0);
  pad.ly = dz(gp.axes[3] ?? 0);
  pad.fire = b(7) || b(5);
  if (pad.mx || pad.my || pad.lx || pad.ly || gp.buttons.some((x) => x.pressed)) inputMode = 'pad';
  if (mode === 'play') {
    if (edge(9)) togglePause();
    if (edge(4)) throwGrenade();
    if (edge(0)) roll();
    if (edge(3)) setWeapon(P.weapon + 1);
    if (edge(2)) reload();
    if (edge(11)) turnAround();
  }
  pad.prev = gp.buttons.map((x) => x.pressed);
}

// ---------------- sound: music and effects, one switch ----------------
const music = $('#music');
music.volume = 0.5;
let soundOn = store.get('raid.sound') !== 'off';
function playMusic() { if (soundOn && !window.RAID_RECORD) music.play().catch(() => {}); }
function unlockAudio() { Sfx.init(); playMusic(); }
function setSound(on) {
  soundOn = on;
  store.set('raid.sound', on ? 'on' : 'off');
  $('#sound').classList.toggle('off', !on);
  Sfx.setMuted(!on);
  if (on) playMusic(); else music.pause();
}
$('#sound').addEventListener('click', (e) => { e.stopPropagation(); Sfx.init(); setSound(!soundOn); });
setSound(soundOn);
// browsers only allow sound after the first tap or key press
addEventListener('pointerdown', unlockAudio, { capture: true });
addEventListener('keydown', unlockAudio, { capture: true });

// ---------------- screens ----------------
let mode = 'title'; // title, select, levels, play, result
let paused = false, shake = 0;
const live = () => mode === 'play' && !paused;
const show = (id) => { for (const s of ['title', 'select', 'levels']) $('#' + s).hidden = s !== id; };
function dismissIntro() {
  const el = $('#intro');
  if (el.classList.contains('out')) return;
  Sfx.init();
  Sfx.slam();
  el.classList.add('out');
  setTimeout(() => (el.hidden = true), 650);
}
$('#intro').addEventListener('click', dismissIntro);
$('#play').addEventListener('click', () => { Sfx.ui(); openSelect(); });

const thumbs = [];
function renderThumbs() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(240, 300);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x202028, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2, 4, 4);
  const rim = new THREE.DirectionalLight(0x8ab8ff, 1.6);
  rim.position.set(-3, 2, -3);
  sc.add(key, rim);
  const cam = new THREE.PerspectiveCamera(30, 240 / 300, 0.1, 50);
  OPERATORS.forEach((o, i) => {
    const s = makeSoldier(o.look);
    s.setGun(WEAPONS[o.gun].id);
    s.group.rotation.y = 0.45;
    sc.add(s.group);
    cam.position.set(0, 1.25, 4.6);
    cam.lookAt(0, 1.0, 0);
    r.render(sc, cam);
    thumbs[i] = r.domElement.toDataURL();
    const face = new THREE.PerspectiveCamera(22, 1, 0.1, 50);
    face.position.set(0.15, 1.72, 1.4);
    face.lookAt(0, 1.68, 0);
    r.setSize(120, 120);
    r.render(sc, face);
    o.face = r.domElement.toDataURL();
    r.setSize(240, 300);
    sc.remove(s.group);
  });
  r.dispose();
}
function openSelect() {
  mode = 'select';
  show('select');
  if (!thumbs.length) renderThumbs();
  const bars = (v, max) => `<i style="width:${Math.round((v / max) * 100)}%"></i>`;
  $('#ops').innerHTML = OPERATORS.map((o, i) => `<button class="op${i === opIdx ? ' on' : ''}" data-op="${i}">
    <img src="${thumbs[i]}" alt=""><span class="op-role">${o.role}</span><b>${o.name}</b><small>${o.blurb}</small>
    <span class="op-stat"><em>Armour</em><span class="sb">${bars(o.hp, 340)}</span></span>
    <span class="op-stat"><em>Speed</em><span class="sb">${bars(o.speed, 1.2)}</span></span>
    <span class="op-stat"><em>Weapon</em><strong>${WEAPONS[o.gun].tag}</strong></span></button>`).join('');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-op]');
  if (b) { Sfx.ui(); setOperator(+b.dataset.op); for (const x of document.querySelectorAll('.op')) x.classList.toggle('on', x === b); return; }
  const l = e.target.closest('[data-level]');
  if (l && !l.disabled) { Sfx.ui(); deploy(+l.dataset.level); }
});
$('#op-next').addEventListener('click', () => { Sfx.ui(); openLevels(); });
$('#op-back').addEventListener('click', () => { mode = 'title'; show('title'); });
function openLevels() {
  mode = 'levels';
  show('levels');
  $('#lv-op').textContent = `${op().name} · ${op().role}`;
  $('#lvls').innerHTML = LEVELS.map((L, i) => `<button class="lvl" data-level="${i}" ${i >= unlocked ? 'disabled' : ''} style="--c:#${L.accent.toString(16).padStart(6, '0')}">
    <span class="lvl-n">${i + 1}</span><span class="lvl-b"><b>${L.name}</b><small>${i >= unlocked ? 'Locked: clear the level before' : L.brief}</small></span>
    <span class="lvl-s">${[0, 1, 2].map((k) => `<i class="${k < (stars[i] ?? 0) ? 'on' : ''}">★</i>`).join('')}</span>${i === LEVELS.length - 1 ? '<em class="boss-tag">Boss</em>' : ''}</button>`).join('');
}
$('#lv-back').addEventListener('click', () => { Sfx.ui(); openSelect(); });
function deploy(i) {
  setLevel(i);
  for (const s of ['title', 'select', 'levels']) $('#' + s).hidden = true;
  $('#result').hidden = true;
  $('#hud').hidden = false;
  mode = 'play';
  paused = false;
  introT = 0;
  hud.banner(`Level ${i + 1}: ${LEVELS[i].name}`, LEVELS[i].brief);
  if (inputMode === 'mouse') { captureMouse(); hud.toast('WASD to move · mouse to look · C to turn around'); }
  if (MOBILE) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
}
$('#res-next').addEventListener('click', () => deploy(levelIdx + 1));
$('#res-retry').addEventListener('click', () => deploy(levelIdx));
$('#res-levels').addEventListener('click', () => { $('#result').hidden = true; $('#hud').hidden = true; openLevels(); });
function togglePause(v = !paused) {
  if (mode !== 'play') return;
  paused = v;
  $('#pause').hidden = !v;
  firing = mouse.down = false;
  if (v) releaseMouse(); else if (inputMode === 'mouse') captureMouse();
}
$('#btn-pause').addEventListener('click', () => togglePause(true));
$('#resume').addEventListener('click', () => togglePause(false));
$('#restart').addEventListener('click', () => { togglePause(false); deploy(levelIdx); });
$('#quit').addEventListener('click', () => { paused = false; $('#pause').hidden = true; mode = 'levels'; $('#hud').hidden = true; openLevels(); });

// ---------------- simulation ----------------
let introT = 0;
function autopilotInput() {
  const tgt = pickTarget();
  const gateShut = world.gates.some((g) => !g.open && g.z > P.pos.z && g.z - P.pos.z < 4);
  const fwd = tgt && Math.hypot(tgt.pos.x - P.pos.x, tgt.pos.z - P.pos.z) < 11 ? 0 : gateShut ? 0 : 1;
  return { fwd, side: Math.sin(P.time * 0.9) * 0.8, fire: !!tgt };
}
function updateLook(dt, fwd, side, wantFire) {
  // right stick, or the left and right arrow keys
  const kx = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  if (pad.lx || pad.ly || kx) turnLook((pad.lx * 2.8 + kx * 2.4) * dt, pad.ly * 1.6 * dt);
  // hold back for a moment without shooting: the camera swings round behind you
  const back = fwd < -0.5 && Math.abs(side) < 0.6 && !wantFire;
  if (!back) { LOOK.backT = 0; LOOK.run = null; }
  else if (!LOOK.run && (LOOK.backT += dt) > 0.4) { LOOK.run = lookDir().negate(); turnAround(); }
  if (LOOK.goal !== null) {
    const left = LOOK.goal - LOOK.yaw;
    LOOK.yaw += left * (1 - Math.exp(-dt * 7));
    if (Math.abs(left) < 0.01) LOOK.goal = null;
  }
  // thumbs are less exact than a mouse, so ease the view toward the locked raider
  if (inputMode !== 'mouse' && !autopilot && lockTarget && alive(lockTarget)) LOOK.yaw = lerpAngle(LOOK.yaw, Math.atan2(lockTarget.pos.x - P.pos.x, lockTarget.pos.z - P.pos.z), Math.min(1, dt * 2.5));
}
function simulate(dt, t) {
  readGamepad();
  if (!live()) return;
  P.time += dt;
  if (P.down > 0) { if ((P.down -= dt) <= 0) respawn(); updateBullets(dt); updateEnemies(dt, t); return; }
  let fwd = 0, side = 0, wantFire = mouse.down || firing || pad.fire;
  if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
  if (keys.has('KeyD')) side += 1;
  if (keys.has('KeyA')) side -= 1;
  fwd -= stick.y + pad.my;
  side += stick.x + pad.mx;
  if (autopilot) { const a = autopilotInput(); fwd = a.fwd; side = a.side; wantFire = a.fire; LOOK.yaw = lerpAngle(LOOK.yaw, 0, Math.min(1, dt * 4)); LOOK.goal = null; }
  updateLook(dt, fwd, side, wantFire);
  // you move the way the camera looks
  const mv = P.move.copy(lookDir()).multiplyScalar(fwd).addScaledVector(lookRight(), side);
  if (mv.lengthSq() > 1) mv.normalize();
  if (LOOK.run) mv.copy(LOOK.run); // keep running the same way while the camera swings round
  const moving = mv.lengthSq() > 0.01;
  const sprint = keys.has('ShiftLeft') && moving && !wantFire && P.ki > 1;
  if (sprint) P.ki -= 12 * dt; else P.ki = Math.min(P.maxKi, P.ki + 14 * dt);
  computeAim();
  lockTarget = wantFire ? pickTarget() : null;
  const aimAt = lockTarget ? lockTarget.pos : wantFire ? aimPoint : null;
  // face the target while shooting, the way you run while running, and where you look otherwise
  const want = aimAt ? Math.atan2(aimAt.x - P.pos.x, aimAt.z - P.pos.z) : moving ? Math.atan2(mv.x, mv.z) : LOOK.yaw;
  P.face = lerpAngle(P.face, want, Math.min(1, dt * (aimAt ? 20 : 11)));
  P.dir = moving ? Math.atan2(mv.x, mv.z) - P.face : 0;
  if (wantFire) fire();
  const before = P.pos.clone();
  const spd = 4.6 * op().speed * (sprint ? 1.5 : 1);
  if (P.roll > 0) { P.roll -= dt; P.pos.addScaledVector(P.rollDir, 9 * dt); }
  else P.pos.addScaledVector(mv, spd * dt);
  resolve(P.pos, 0.42);
  P.speed = before.distanceTo(P.pos) / Math.max(dt, 1e-4);
  P.cooldown = Math.max(0, P.cooldown - dt);
  if (P.reload > 0 && (P.reload -= dt) <= 0) { P.reload = 0; P.ammo[P.weapon] = WEAPONS[P.weapon].clip; }
  P.bloom = Math.max(0, P.bloom - dt * 2.5);
  P.lastHit += dt;
  if (P.lastHit > 3) P.hp = Math.min(P.maxHp, P.hp + (op().regen ?? 9) * dt);
  P.hurt = Math.max(0, P.hurt - dt * 1.2);
  P.streakT -= dt;
  if (P.bombs < P.maxBombs && (P.bombT += dt) > 10) { P.bombs++; P.bombT = 0; }
  updateBullets(dt);
  updateGrenades(dt);
  updateEnemies(dt, t);
  updateWaves(dt);
}
function animatePlayer(dt) {
  const g = player.group;
  g.position.copy(P.pos);
  g.rotation.y = P.face;
  player.pitch = mode === 'play' && (lockTarget || mouse.down || firing) ? -LOOK.pitch * 0.5 - 0.04 : 0;
  animateSoldier(player, dt, P.speed, P.roll > 0 ? P.roll / 0.42 : 0, P.dir);
}

// ---------------- camera: over the shoulder, free to turn ----------------
const camPos = new THREE.Vector3(0, 3, -6), camLook = new THREE.Vector3(0, 1.5, 10), camPivot = new THREE.Vector3();
let cineCam = null; // the trailer recorder can take over the camera
function updateCamera(dt, t) {
  if (cineCam) { cineCam(camera, t, P); sun.position.set(camera.position.x + 8, 30, camera.position.z - 6); sun.target.position.set(camera.position.x, 0, camera.position.z + 8); return; }
  if (mode === 'play' || mode === 'result') {
    if (introT === 0) { camPivot.copy(P.pos); LOOK.dist = 9; }
    introT += dt;
    camPivot.lerp(P.pos, 1 - Math.exp(-dt * 16));
    const cp = Math.cos(LOOK.pitch);
    camDir.set(Math.sin(LOOK.yaw) * cp, Math.sin(LOOK.pitch), Math.cos(LOOK.yaw) * cp);
    camLook.copy(camPivot).addScaledVector(lookRight(), 0.8).setY(1.95);
    // pull in when something solid is behind the camera
    let room = 5;
    for (let d = 0.6; d <= 5; d += 0.2) if (blocked(camLook.x - camDir.x * d, camLook.z - camDir.z * d, camLook.y - camDir.y * d)) { room = Math.max(0.8, d - 0.35); break; }
    if (camDir.y > 0) room = Math.min(room, (camLook.y - 0.35) / camDir.y); // stay above the floor
    LOOK.dist = room < LOOK.dist && introT > 1.6 ? room : LOOK.dist + (room - LOOK.dist) * (1 - Math.exp(-dt * 4));
    camPos.copy(camLook).addScaledVector(camDir, -LOOK.dist);
    camLook.addScaledVector(camDir, 10);
  } else {
    // menus: a slow drift up the lane, past the chosen operator
    camPos.set(Math.sin(t * 0.2) * 2.2 + 1.5, 2.2 + Math.sin(t * 0.3) * 0.3, P.pos.z + 4.2);
    camLook.set(0, 1.3, P.pos.z);
  }
  camera.position.copy(camPos);
  if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake = Math.max(0, shake - dt * 1.8); }
  camera.lookAt(camLook);
  sun.position.set(P.pos.x + 8, 30, P.pos.z - 6);
  // keep the shadows sharp in front of the camera, whichever way it looks
  const ahead = mode === 'play' ? lookDir(tB).multiplyScalar(8) : tB.set(0, 0, 0);
  sun.position.add(ahead);
  sun.target.position.copy(P.pos).add(ahead).setY(0);
}

// ---------------- loop ----------------
const clock = new THREE.Clock();
let t = 0;
function step(dt) {
  t += dt;
  if (mode === 'play') simulate(dt, t);
  if (mode !== 'play' || live()) updateParticles(dt);
  if (mode !== 'play' && mode !== 'result') { P.face = Math.PI + Math.sin(t * 0.5) * 0.3; P.speed = 0; }
  animatePlayer(dt);
  updateCamera(dt, t);
  world.update(t, dt);
  if (mode === 'play' || mode === 'result') {
    hud.update(P, WEAPONS[P.weapon], op(), waves, enemies.filter(alive).length);
    hud.hurt(P.down > 0 ? 0.9 : P.hurt * 0.85);
    hud.boss(boss, alive(boss));
    const xh = lockTarget ? hud.project(new THREE.Vector3(lockTarget.pos.x, lockTarget.chest, lockTarget.pos.z)) : null;
    const v = view();
    hud.crosshair(live() && P.down <= 0, xh ? xh.x : ((mouseNdc.x + 1) / 2) * v.w, xh ? xh.y : ((1 - mouseNdc.y) / 2) * v.h, P.bloom, !!lockTarget, inputMode === 'mouse' || !!xh);
  }
  composer.render();
}
function frame() {
  requestAnimationFrame(frame);
  if (window.RAID_RECORD) return; // the recorder drives step() itself
  step(Math.min(clock.getDelta(), 0.05));
}
requestAnimationFrame(() => setTimeout(() => {
  try {
    renderThumbs();
    setOperator(opIdx);
    setLevel(0);
    P.pos.set(0, 0, 14);
    frame();
    $('#play').disabled = false;
    $('#play').textContent = 'Play';
  } catch (err) { window.raidError?.(err.message || err); }
}, 60));
function onResize() {
  window.raidLayout?.();
  const { w, h } = view();
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
}
addEventListener('resize', onResize);
if (window.ResizeObserver) new ResizeObserver(onResize).observe($('#app'));
addEventListener('orientationchange', () => { setTimeout(onResize, 250); setTimeout(onResize, 700); });

// For checks and for recording the trailer.
window.raid = {
  P, LOOK, enemies, turnAround, deploy, setOperator, step, dismissIntro, openSelect, openLevels, explode, OPERATORS,
  scene, camera, THREE, makeSoldier, WEAPONS,
  set cine(f) { cineCam = f; },
  /** Jump to section k with the earlier ones already cleared (for the trailer). */
  skipTo(k) {
    for (let i = 0; i < k; i++) { waves[i].started = waves[i].cleared = true; world.openGate(i); }
    P.pos.set(0, 0, waves[k].at - 1);
    P.checkpoint = P.pos.z - 0.5;
  },
  set autopilot(v) { autopilot = v; }, set god(v) { godMode = v; }, get mode() { return mode; },
};
