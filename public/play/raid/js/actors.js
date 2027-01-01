// Soldiers (the player and the hostiles) and their guns, built from
// primitives. Everything faces +z; the right hand side is -x.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const glow = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function mesh(parent, geo, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
/** A tapered cylinder from point a to point b (a limb). */
function limb(parent, a, b, r1, r2, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, dir.length(), 10), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ---------------- muzzle flash ----------------
let flashTex = null;
function getFlashTex() {
  if (flashTex) return flashTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,230,1)');
  r.addColorStop(0.25, 'rgba(255,200,90,.9)');
  r.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = r;
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, rad = i % 2 ? 12 : 32;
    g.lineTo(32 + Math.cos(a) * rad, 32 + Math.sin(a) * rad);
  }
  g.fill();
  flashTex = new THREE.CanvasTexture(c);
  flashTex.colorSpace = THREE.SRGBColorSpace;
  return flashTex;
}
function makeFlash() {
  const mat = new THREE.MeshBasicMaterial({ map: getFlashTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, color: new THREE.Color(3, 2.4, 1.6) });
  const f = new THREE.Group();
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.6), mat);
  p2.rotation.y = Math.PI / 2;
  p2.position.z = 0.18;
  const p3 = p2.clone();
  p3.rotation.set(0, Math.PI / 2, Math.PI / 2);
  f.add(p1, p2, p3);
  f.visible = false;
  return f;
}

// ---------------- guns ----------------
/** kind: rifle | shotgun | dmr | lmg. The stock is at -z, the muzzle at +z. */
export function makeGun(kind) {
  const g = new THREE.Group();
  const black = std(0x1c1e21, { roughness: 0.45, metalness: 0.65 });
  const dark = std(0x2d3034, { roughness: 0.5, metalness: 0.5 });
  const tan = std(0x8a7756, { roughness: 0.75 });
  const wood = std(0x6a4024, { roughness: 0.55 });
  const lens = new THREE.MeshStandardMaterial({ color: 0x14324e, roughness: 0.05, metalness: 0.9, emissive: 0x1a4a7a, emissiveIntensity: 0.8 });
  const box = (w, h, d, mat, x, y, z, rx = 0) => { const m = mesh(g, Bx(w, h, d), mat, x, y, z); m.rotation.x = rx; return m; };
  const tube = (r, len, mat, y, z, x = 0) => { const m = mesh(g, new THREE.CylinderGeometry(r, r, len, 14), mat, x, y, z); m.rotation.x = Math.PI / 2; return m; };
  let muzzleZ = 0.86;

  if (kind === 'rifle' || kind === 'lmg') {
    const body = kind === 'lmg' ? black : tan;
    box(0.064, 0.088, 0.42, dark, 0, 0, 0.08);
    box(0.05, 0.018, 0.48, black, 0, 0.053, 0.13);
    box(0.072, 0.078, 0.3, body, 0, 0, 0.42);
    for (let i = 0; i < 5; i++) box(0.075, 0.012, 0.025, black, 0, 0.022, 0.31 + i * 0.05);
    tube(0.014, kind === 'lmg' ? 0.42 : 0.3, black, 0, kind === 'lmg' ? 0.76 : 0.69);
    tube(0.023, 0.08, black, 0, kind === 'lmg' ? 0.99 : 0.86);
    box(0.04, 0.12, 0.05, black, 0, -0.09, -0.05, -0.35);
    box(0.054, 0.092, 0.25, body, 0, -0.008, -0.25);
    box(0.058, 0.13, 0.03, black, 0, -0.02, -0.385);
    if (kind === 'lmg') {
      box(0.13, 0.13, 0.15, std(0x3a4430), -0.06, -0.1, 0.12);
      for (const s of [-1, 1]) { const b = mesh(g, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), black, s * 0.03, -0.12, 0.6); b.rotation.x = 0.3; }
      muzzleZ = 1.03;
    } else {
      box(0.046, 0.2, 0.078, black, 0, -0.13, 0.15, 0.22);
      tube(0.027, 0.16, black, 0.097, 0.1);
      tube(0.025, 0.012, lens, 0.097, 0.185);
      tube(0.025, 0.012, lens, 0.097, 0.015);
      box(0.03, 0.04, 0.03, black, 0, 0.07, 0.05);
      box(0.03, 0.04, 0.03, black, 0, 0.07, 0.15);
      box(0.012, 0.03, 0.012, black, 0, 0.075, 0.55);
      muzzleZ = 0.9;
    }
  } else if (kind === 'shotgun') {
    box(0.064, 0.09, 0.28, dark, 0, 0, 0.02);
    tube(0.019, 0.64, black, 0.02, 0.48);
    tube(0.017, 0.5, black, -0.025, 0.4);
    box(0.066, 0.066, 0.2, wood, 0, -0.03, 0.44);
    box(0.04, 0.12, 0.05, wood, 0, -0.09, -0.1, -0.35);
    const stock = box(0.055, 0.11, 0.34, wood, 0, -0.04, -0.3);
    stock.rotation.x = 0.1;
    box(0.06, 0.13, 0.03, black, 0, -0.06, -0.47);
    mesh(g, new THREE.SphereGeometry(0.008, 6, 4), glow(0xfff0c0, 1.5), 0, 0.045, 0.79);
    muzzleZ = 0.81;
  } else {
    // dmr: long barrel, big scope, folded bipod
    box(0.066, 0.092, 0.46, tan, 0, 0, 0.06);
    box(0.05, 0.018, 0.5, black, 0, 0.055, 0.1);
    box(0.074, 0.08, 0.36, tan, 0, 0, 0.47);
    tube(0.016, 0.5, black, 0, 0.88);
    tube(0.026, 0.12, black, 0, 1.15);
    box(0.05, 0.13, 0.09, black, 0, -0.11, 0.14, 0.05);
    box(0.04, 0.12, 0.05, black, 0, -0.09, -0.07, -0.35);
    box(0.056, 0.1, 0.3, tan, 0, -0.01, -0.3);
    box(0.05, 0.04, 0.16, black, 0, 0.06, -0.3);
    box(0.06, 0.14, 0.03, black, 0, -0.02, -0.46);
    tube(0.036, 0.32, black, 0.115, 0.08);
    tube(0.044, 0.06, black, 0.115, 0.26);
    tube(0.04, 0.012, lens, 0.115, 0.292);
    tube(0.03, 0.012, lens, 0.115, -0.085);
    for (const z of [0, 0.16]) box(0.034, 0.05, 0.03, black, 0, 0.08, z);
    for (const s of [-1, 1]) mesh(g, new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), black, s * 0.025, -0.05, 0.66).rotation.x = Math.PI / 2;
    muzzleZ = 1.22;
  }
  bake(g);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, muzzleZ);
  g.add(muzzle);
  const flash = makeFlash();
  muzzle.add(flash);
  return { group: g, muzzle, flash, kind };
}

// ---------------- soldiers ----------------
// shirt = undersuit, plate = main armour, trim = second colour, bulk = how wide the armour is
const LOOKS = {
  hostile: { shirt: 0x1c1a22, plate: 0x3d2b3a, trim: 0x9c1f2c, helmC: 0x2b2029, visor: 0xff2a1a, accent: 0xff3a2a, helm: 'raider' },
  heavy: { shirt: 0x1c1a22, plate: 0x4a3038, trim: 0xb02a22, helmC: 0x33242b, visor: 0xff5a1a, accent: 0xff4a1a, helm: 'brute', bulk: 1.28 },
};
const RB = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
/** A smooth turned shape from [radius, y] pairs, bottom to top. */
const turned = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
/** Merge the meshes directly inside a group that share a material, so a detailed soldier stays cheap to draw. */
function bake(group) {
  const sets = new Map();
  for (const m of group.children) {
    if (!m.isMesh) continue;
    const key = m.material.uuid + m.castShadow;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(m);
  }
  for (const list of sets.values()) {
    const geos = list.map((m) => { m.updateMatrix(); const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); return g.applyMatrix4(m.matrix); });
    const one = new THREE.Mesh(mergeGeometries(geos), list[0].material);
    one.castShadow = list[0].castShadow;
    one.receiveShadow = true;
    for (const m of list) { group.remove(m); m.geometry.dispose(); }
    geos.forEach((g) => g.dispose());
    group.add(one);
  }
}

/** look: 'hostile', 'heavy', or an operator's own look. */
export function makeSoldier(look = 'hostile') {
  const L = typeof look === 'string' ? LOOKS[look] : look;
  const operator = typeof look !== 'string';
  const bulk = L.bulk ?? 1;
  const mats = [];
  const M = (hex, o) => { const m = std(hex, { emissive: 0xffffff, emissiveIntensity: 0, ...o }); mats.push(m); return m; };
  const under = M(L.shirt, { roughness: 0.75 }), plate = M(L.plate, { roughness: 0.36, metalness: 0.12 }), trim = M(L.trim, { roughness: 0.42, metalness: 0.12 });
  const black = M(0x15161b, { roughness: 0.55 }), helmM = M(L.helmC, { roughness: 0.28, metalness: 0.15 });
  const light = glow(L.accent, 2.3), visor = new THREE.MeshStandardMaterial({ color: L.visor, emissive: L.visor, emissiveIntensity: 0.75, roughness: 0.08, metalness: 0.3 });

  const group = new THREE.Group(), root = new THREE.Group(), lower = new THREE.Group();
  group.add(root);
  root.add(lower);

  // ---- legs: shaped thigh and calf, with plates over the undersuit
  const leg = (s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.108, 0.93, 0);
    lower.add(hip);
    mesh(hip, turned([[0, -0.47], [0.058, -0.46], [0.066, -0.36], [0.088, -0.18], [0.096, -0.05], [0.08, 0.04], [0, 0.07]]), under, 0, 0, 0);
    const th = mesh(hip, RB(0.135 * bulk, 0.25, 0.08, 0.035), plate, s * 0.014, -0.2, 0.058);
    th.rotation.x = 0.07;
    mesh(hip, RB(0.045, 0.2, 0.12, 0.02), trim, s * 0.092 * bulk, -0.19, 0);
    mesh(hip, RB(0.12, 0.026, 0.165, 0.012), black, 0, -0.35, 0);
    const knee = new THREE.Group();
    knee.position.set(0, -0.45, 0);
    hip.add(knee);
    mesh(knee, new THREE.SphereGeometry(0.063, 14, 10), under, 0, 0, 0);
    mesh(knee, RB(0.108, 0.115, 0.06, 0.028), trim, 0, 0.004, 0.058).rotation.x = -0.1;
    mesh(knee, turned([[0, -0.42], [0.045, -0.41], [0.05, -0.32], [0.07, -0.16], [0.066, -0.06], [0.055, 0]]), under, 0, 0, -0.008);
    const shin = mesh(knee, RB(0.108 * bulk, 0.27, 0.075, 0.034), plate, 0, -0.2, 0.043);
    shin.rotation.x = 0.06;
    mesh(knee, RB(0.016, 0.15, 0.012, 0.005), light, 0, -0.2, 0.084, false).rotation.x = 0.06;
    mesh(knee, RB(0.09 * bulk, 0.18, 0.045, 0.02), plate, 0, -0.17, -0.068);
    // boot: cuff, foot, toe cap and sole
    mesh(knee, turned([[0.066, -0.42], [0.074, -0.38], [0.07, -0.32], [0.058, -0.31]]), black, 0, 0, 0);
    mesh(knee, RB(0.112, 0.09, 0.24, 0.04), black, 0, -0.425, 0.035);
    mesh(knee, RB(0.116, 0.065, 0.1, 0.03), trim, 0, -0.437, 0.125);
    mesh(knee, RB(0.122, 0.028, 0.275, 0.012), black, 0, -0.466, 0.042);
    bake(knee);
    bake(hip);
    return { hip, knee };
  };
  const legs = { L: leg(1), R: leg(-1) };
  const pelvis = mesh(lower, turned([[0, -0.1], [0.09, -0.09], [0.155, 0], [0.15, 0.08], [0.128, 0.14]]), under, 0, 0.94, 0);
  pelvis.scale.z = 0.76;
  mesh(lower, RB(0.1, 0.13, 0.05, 0.022), plate, 0, 0.915, 0.1);
  for (const s of [-1, 1]) mesh(lower, RB(0.055, 0.15, 0.17, 0.025), plate, s * 0.165 * bulk, 0.93, 0).rotation.z = s * 0.16;
  bake(lower);

  // ---- torso: narrow waist, broad chest
  const upper = new THREE.Group();
  upper.position.y = 0.95;
  root.add(upper);
  mesh(upper, turned([[0.13, 0.04], [0.128, 0.14], [0.15, 0.26], [0.185, 0.4], [0.18, 0.5], [0.12, 0.56], [0.06, 0.6]]), under, 0, 0, 0).scale.set(1, 1, 0.72);
  const belt = mesh(upper, turned([[0.142, 0.055], [0.152, 0.07], [0.152, 0.105], [0.142, 0.12]]), black, 0, 0, 0);
  belt.scale.z = 0.8;
  mesh(upper, RB(0.07, 0.05, 0.03, 0.012), trim, 0, 0.088, 0.12);
  for (const s of [-1, 1]) mesh(upper, RB(0.075, 0.09, 0.055, 0.02), trim, s * 0.105, 0.075, -0.1);
  for (let i = 0; i < 2; i++) mesh(upper, RB(0.17 - i * 0.015, 0.05, 0.05, 0.02), plate, 0, 0.225 - i * 0.062, 0.095 - i * 0.006);
  const shell = mesh(upper, turned([[0.165, 0.27], [0.182, 0.285], [0.215, 0.41], [0.205, 0.5], [0.15, 0.56], [0.1, 0.575]]), plate, 0, 0, 0);
  shell.scale.set(bulk, 1, 0.76);
  for (const s of [-1, 1]) {
    const pec = mesh(upper, RB(0.165 * bulk, 0.15, 0.07, 0.034), plate, s * 0.088 * bulk, 0.43, 0.138);
    pec.rotation.set(-0.12, s * 0.24, s * 0.07);
    mesh(upper, RB(0.05, 0.19, 0.17, 0.024), trim, s * 0.183 * bulk, 0.35, 0).rotation.z = -s * 0.14;
  }
  mesh(upper, RB(0.05, 0.13, 0.04, 0.016), black, 0, 0.415, 0.163);
  mesh(upper, new THREE.CylinderGeometry(0.017, 0.017, 0.014, 6), light, 0, 0.44, 0.186, false).rotation.x = Math.PI / 2;
  const collar = mesh(upper, new THREE.TorusGeometry(0.1, 0.027, 8, 22), trim, 0, 0.575, -0.004);
  collar.rotation.x = Math.PI / 2 + 0.12;
  mesh(upper, new THREE.CylinderGeometry(0.06, 0.07, 0.12, 14), black, 0, 0.6, 0);

  // ---- back: the side the player sees. A thruster pack with a glowing spine
  mesh(upper, RB(0.25 * bulk, 0.3, 0.09, 0.04), plate, 0, 0.4, -0.175);
  mesh(upper, RB(0.13, 0.35, 0.07, 0.03), trim, 0, 0.385, -0.215);
  mesh(upper, RB(0.02, 0.22, 0.012, 0.005), light, 0, 0.41, -0.252, false);
  for (const s of [-1, 1]) {
    const x = s * 0.115 * bulk;
    mesh(upper, turned([[0.03, 0.2], [0.046, 0.215], [0.052, 0.27], [0.052, 0.44], [0.036, 0.5], [0, 0.515]], 16), plate, x, 0, -0.225);
    mesh(upper, new THREE.CylinderGeometry(0.054, 0.054, 0.02, 16), black, x, 0.4, -0.225);
    mesh(upper, new THREE.CylinderGeometry(0.036, 0.044, 0.045, 14), black, x, 0.195, -0.225);
    mesh(upper, new THREE.CylinderGeometry(0.03, 0.026, 0.016, 14), light, x, 0.17, -0.225, false);
  }

  // ---- shoulders: two layered shells and a light edge
  for (const s of [-1, 1]) {
    const x = s * 0.258 * bulk;
    const cap = mesh(upper, new THREE.SphereGeometry(0.108 * Math.sqrt(bulk), 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), plate, x, 0.475, 0);
    cap.scale.set(0.95, 0.92, 1.08);
    cap.rotation.z = -s * 0.42;
    const low = mesh(upper, new THREE.SphereGeometry(0.098 * Math.sqrt(bulk), 18, 10, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.3), trim, x + s * 0.016, 0.435, 0);
    low.scale.set(0.95, 1, 1.05);
    low.rotation.z = -s * 0.34;
    mesh(upper, RB(0.012, 0.014, 0.12, 0.005), light, x + s * 0.072 * bulk, 0.532, 0, false).rotation.z = -s * 0.7;
  }

  if (L.mantle) {
    // a hooded shoulder wrap with a short cape
    const cloth = M(L.mantle, { roughness: 0.95, side: THREE.DoubleSide });
    const wrap = mesh(upper, turned([[0.245, 0.45], [0.235, 0.5], [0.17, 0.575], [0.115, 0.62], [0.105, 0.6]], 24), cloth, 0, 0, -0.015);
    wrap.scale.set(1.08, 1, 0.88);
    const cg = new THREE.PlaneGeometry(0.44, 0.62, 10, 8), cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const k = 0.5 - cp.getY(i) / 0.62;
      cp.setXYZ(i, cp.getX(i) * (0.85 + k * 0.35), 0.5 - k * 0.62, -0.285 - k * 0.07 + Math.cos(cp.getX(i) * 34) * 0.014 * k + Math.abs(cp.getX(i)) * 0.18);
    }
    cg.computeVertexNormals();
    mesh(upper, cg, cloth, 0, 0, 0);
  }

  helmet(upper, L, { helmM, trim, black, light, visor, plate });

  // ---- arms: hands on the grip and the fore-end of whatever gun is mounted
  const mount = new THREE.Group();
  mount.position.set(-0.1, 0.42, 0.31); // the stock rests against the chest, not through it
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const hand = { R: mount.position.clone().add(V(0, -0.1, -0.06)), L: mount.position.clone().add(V(0.004, -0.05, 0.25)) };
  const shoulder = { R: V(-0.235 * bulk, 0.47, 0), L: V(0.235 * bulk, 0.47, 0) }, elbow = { R: V(-0.32 * bulk, 0.235, 0.05), L: V(0.215, 0.235, 0.27) };
  for (const k of ['R', 'L']) {
    const a = shoulder[k], b = elbow[k], c = hand[k];
    limb(upper, a, b, 0.062, 0.05, under);
    limb(upper, b, c, 0.05, 0.034, under);
    mesh(upper, new THREE.SphereGeometry(0.053, 14, 10), trim, b.x, b.y, b.z);
    // gauntlet over the forearm, with a light band
    const p = (t) => b.clone().lerp(c, t);
    limb(upper, p(0.2), p(0.78), 0.062 * bulk, 0.047 * bulk, plate);
    limb(upper, p(0.62), p(0.67), 0.055 * bulk, 0.054 * bulk, light).castShadow = false;
    const fist = mesh(upper, RB(0.07, 0.085, 0.08, 0.028), black, c.x, c.y, c.z);
    fist.rotation.x = -0.3;
    mesh(upper, RB(0.076, 0.03, 0.05, 0.012), trim, c.x, c.y + 0.03, c.z - 0.012);
  }
  bake(upper);
  upper.add(mount);

  const s = { group, root, lower, upper, legs, mount, mats, gun: null, phase: 0, idle: Math.random() * 6, recoil: 0, look: operator ? 'player' : look };
  s.setGun = (kind) => {
    if (s.gun) mount.remove(s.gun.group);
    s.gun = makeGun(kind);
    s.gun.group.scale.setScalar(operator ? 1.12 : 1.05);
    mount.add(s.gun.group);
    return s.gun;
  };
  s.setGun(look === 'heavy' ? 'lmg' : 'rifle');
  return s;
}

/** A fitted helmet: shell, jaw, wrap-round visor, ear pods, and a style of its own per character. */
function helmet(upper, L, { helmM, trim, black, light, visor, plate }) {
  const y = 0.745;
  const shell = mesh(upper, new THREE.SphereGeometry(0.135, 26, 18), helmM, 0, y + 0.012, -0.006);
  shell.scale.set(0.93, 1.04, 1.1);
  mesh(upper, RB(0.165, 0.085, 0.15, 0.04), helmM, 0, y - 0.085, 0.045); // jaw
  mesh(upper, RB(0.07, 0.045, 0.03, 0.012), black, 0, y - 0.09, 0.122); // breather
  for (const s of [-1, 1]) mesh(upper, RB(0.03, 0.03, 0.04, 0.012), trim, s * 0.058, y - 0.09, 0.112);
  mesh(upper, RB(0.19, 0.07, 0.07, 0.03), trim, 0, y - 0.075, -0.1); // neck guard
  mesh(upper, RB(0.09, 0.014, 0.014, 0.005), light, 0, y - 0.03, -0.153, false); // tail light
  for (const s of [-1, 1]) {
    mesh(upper, new THREE.CylinderGeometry(0.042, 0.046, 0.034, 18), trim, s * 0.128, y - 0.005, 0).rotation.z = Math.PI / 2;
    mesh(upper, new THREE.CylinderGeometry(0.02, 0.02, 0.04, 14), light, s * 0.13, y - 0.005, 0, false).rotation.z = Math.PI / 2;
  }
  // part of a sphere just outside the shell, centred on +z
  const band = (top, height, wide, mat, r = 0.139, cast = false) => {
    const m = mesh(upper, new THREE.SphereGeometry(r, 26, 10, Math.PI / 2 - wide / 2, wide, top, height), mat, 0, y + 0.012, -0.004, cast);
    m.scale.set(0.94, 1.03, 1.11);
    return m;
  };
  const ridge = (mat, w, h) => { const m = mesh(upper, new THREE.TorusGeometry(0.143, h, 6, 22, Math.PI * 0.8), mat, 0, y + 0.012, -0.004); m.rotation.set(0, Math.PI / 2, 0); m.rotation.y = -Math.PI / 2; m.rotation.z = 0; m.scale.set(1.09, 1.02, w); return m; };
  if (L.helm === 'visor') {
    band(1.12, 0.62, 2.5, black, 0.1375);
    band(1.34, 0.17, 2.4, visor, 0.1405);
    ridge(trim, 1.2, 0.012);
  } else if (L.helm === 'goggle') {
    band(1.12, 0.66, 2.3, black, 0.1375);
    for (const s of [-1, 1]) {
      mesh(upper, new THREE.CylinderGeometry(0.044, 0.04, 0.045, 20), trim, s * 0.052, y + 0.022, 0.138).rotation.x = Math.PI / 2;
      mesh(upper, new THREE.CylinderGeometry(0.033, 0.033, 0.05, 20), visor, s * 0.052, y + 0.022, 0.142, false).rotation.x = Math.PI / 2;
    }
    mesh(upper, new THREE.CylinderGeometry(0.004, 0.006, 0.17, 6), black, -0.128, y + 0.1, -0.03);
  } else if (L.helm === 'raider' || L.helm === 'brute') {
    band(1.05, 0.8, 2.3, black, 0.1375);
    for (const s of [-1, 1]) {
      const eye = mesh(upper, RB(0.072, 0.02, 0.02, 0.008), visor, s * 0.05, y + 0.022, 0.146, false);
      eye.rotation.set(0, s * 0.3, s * 0.32);
      if (L.helm === 'brute') {
        const horn = mesh(upper, new THREE.ConeGeometry(0.03, 0.17, 12), trim, s * 0.12, y + 0.13, 0.02);
        horn.rotation.set(0.25, 0, -s * 0.55);
      }
    }
    ridge(trim, L.helm === 'brute' ? 2.4 : 1.6, 0.013);
  } else {
    band(1.02, 0.72, 2.35, black, 0.1372);
    band(1.08, 0.58, 2.2, visor, 0.14);
    if (L.helm === 'crest') {
      const fin = mesh(upper, new THREE.TorusGeometry(0.15, 0.03, 8, 22, Math.PI * 0.75), trim, 0, y + 0.012, -0.012);
      fin.rotation.y = -Math.PI / 2;
      fin.rotation.z = 0;
      fin.scale.set(1.08, 1.1, 0.55);
    } else ridge(trim, 2.6, 0.01);
  }
  mesh(upper, RB(0.08, 0.02, 0.03, 0.008), plate, 0, y + 0.105, 0.105).rotation.x = -0.7;
}

/** Walk cycle, breathing, lean and recoil. speed in m/s; dir is the way the feet travel, relative to the chest. */
export function animateSoldier(s, dt, speed, rolling = 0, dir = 0) {
  const k = Math.min(1, speed / 4);
  // the hips turn toward the way the soldier travels; walking backward plays the steps in reverse
  let turn = Math.atan2(Math.sin(dir), Math.cos(dir)), way = 1;
  if (Math.abs(turn) > 1.75) { turn -= Math.sign(turn) * Math.PI; way = -1; }
  if (s.lower) s.lower.rotation.y += (turn * 0.75 * k - s.lower.rotation.y) * Math.min(1, dt * 10);
  s.phase += dt * (3.5 + speed * 1.5) * way;
  s.idle += dt;
  const sin = Math.sin(s.phase), breath = Math.sin(s.idle * 1.8) * (1 - k);
  const step = 0.72 * k;
  s.legs.L.hip.rotation.x = -sin * step - 0.12 * k;
  s.legs.R.hip.rotation.x = sin * step - 0.12 * k;
  s.legs.L.knee.rotation.x = 0.06 + Math.max(0, Math.sin(s.phase - 1.1)) * 1.15 * k;
  s.legs.R.knee.rotation.x = 0.06 + Math.max(0, Math.sin(s.phase + Math.PI - 1.1)) * 1.15 * k;
  s.legs.L.hip.rotation.z = 0.05 * (1 - k);
  s.legs.R.hip.rotation.z = -0.05 * (1 - k);
  s.root.position.y = Math.abs(Math.cos(s.phase)) * 0.05 * k - 0.012;
  s.upper.position.y = 0.95 + breath * 0.006;
  s.upper.rotation.y = sin * 0.07 * k;
  s.upper.rotation.z = Math.cos(s.phase) * 0.02 * k;
  s.upper.rotation.x = (s.pitch ?? 0) + 0.09 * k * way + breath * 0.008;
  // a quick crouched dive while rolling (rolling runs 1 → 0)
  const dive = rolling > 0 ? Math.sin(rolling * Math.PI) : 0;
  s.root.rotation.x = dive * 0.55;
  s.root.position.y -= dive * 0.32;
  s.recoil = Math.max(0, s.recoil - dt * 9);
  s.mount.position.z = 0.31 - s.recoil * 0.05;
  s.mount.rotation.x = -s.recoil * 0.1;
  if (s.gun.flash.visible && (s.flashT = (s.flashT ?? 0) - dt) <= 0) s.gun.flash.visible = false;
}

export function flashMuzzle(s) {
  s.gun.flash.visible = true;
  s.gun.flash.rotation.z = Math.random() * Math.PI;
  s.gun.flash.scale.setScalar(0.8 + Math.random() * 0.5);
  s.flashT = 0.05;
  s.recoil = 1;
}

// ---------------- shades (the enemies) ----------------
/** A shade: a floating ink spirit with ember eyes that spits glowing ink. The elite (Ō-kage) wears a mask and horns. */
export function makeShade(elite = false) {
  const group = new THREE.Group();
  const float = new THREE.Group();
  float.position.y = 0.95;
  group.add(float);
  const mats = [];
  const M = (hex, o) => { const m = std(hex, { emissive: 0xffffff, emissiveIntensity: 0, ...o }); mats.push(m); return m; };
  const ink = M(elite ? 0x1d0f22 : 0x110d18, { roughness: 0.3, metalness: 0.25 });
  mesh(float, new THREE.SphereGeometry(0.55, 24, 18), ink, 0, 0, 0).scale.set(1, 1.2, 1);
  const tail = mesh(float, new THREE.ConeGeometry(0.42, 0.95, 18), ink, 0, -0.72, -0.05);
  tail.rotation.x = Math.PI + 0.2;
  const eyeM = glow(elite ? 0xff3b2f : 0xff7a2a, 3.4);
  for (const s of [-1, 1]) mesh(float, new THREE.SphereGeometry(0.08, 12, 8), eyeM, s * 0.18, 0.12, elite ? 0.53 : 0.48, false).scale.set(1, 0.7, 0.5);
  mesh(float, Bx(0.22, 0.035, 0.02), eyeM, 0, -0.1, elite ? 0.5 : 0.53, false);
  const wisps = [];
  for (let i = 0; i < 3; i++) wisps.push(mesh(float, new THREE.SphereGeometry(0.1, 8, 6), ink, 0, 0, 0));
  if (elite) {
    mesh(float, new THREE.SphereGeometry(0.42, 20, 14), M(0xe9e0cc, { roughness: 0.5 }), 0, 0.1, 0.36).scale.set(1, 1.1, 0.38);
    for (const s of [-1, 1]) {
      mesh(float, Bx(0.05, 0.22, 0.02), M(0xb8302a), s * 0.2, 0.3, 0.52).rotation.z = s * 0.4;
      mesh(float, new THREE.ConeGeometry(0.09, 0.45, 10), M(0xc23b22), s * 0.28, 0.62, 0.1).rotation.z = -s * 0.4;
    }
  }
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -0.08, 0.62);
  float.add(muzzle);
  const flash = makeFlash();
  muzzle.add(flash);
  const s = { group, float, mats, wisps, gun: { muzzle, flash }, recoil: 0, flashT: 0, phase: Math.random() * 10 };
  s.animate = (dt, speed, t) => {
    float.position.y = 0.95 + Math.sin(t * 2.2 + s.phase) * 0.12;
    float.rotation.z = Math.sin(t * 1.7 + s.phase) * 0.08;
    float.rotation.x = Math.min(0.35, speed * 0.08);
    wisps.forEach((w, i) => w.position.set(Math.cos(t * 2 + i * 2.1 + s.phase) * 0.72, Math.sin(t * 3 + i) * 0.3 - 0.25, Math.sin(t * 2 + i * 2.1 + s.phase) * 0.72));
    s.recoil = Math.max(0, s.recoil - dt * 6);
    float.scale.setScalar(1 + s.recoil * 0.12);
    if (flash.visible && (s.flashT -= dt) <= 0) flash.visible = false;
  };
  return s;
}
