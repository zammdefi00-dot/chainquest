// The world: the keeper's house, the village around it, the shrine path, the
// pond, the forest on the hills and the night sky. Everything is built from
// code (boxes, cylinders, cones, canvas textures) — there are no model files.
import * as THREE from 'three';

export const PLAY_RADIUS = 44;
export const colliders = [];
export const mapData = { trees: [], lanterns: [], buildings: [], pond: { x: -15, z: 11, r: 4.8 }, torii: null, shrine: null, well: { x: 8, z: 7 } };
export const pathX = (z) => Math.sin(z * 0.11) * 2.2;

// Seeded random so the village is laid out the same way every time.
let seed = 1115;
export const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const rr = (a, b) => a + rand() * (b - a);
export const pick = (a) => a[Math.floor(rand() * a.length)];

export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
export const glowMat = (hex, k = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
export const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const C = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);

export function add(parent, geo, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const boxCol = (cx, cz, w, d, h = 40) => colliders.push({ type: 'box', minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, h });
export const circCol = (x, z, r, h = 40) => colliders.push({ type: 'circle', x, z, r, h });

// ---------------- canvas textures ----------------
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}
const planksTex = () =>
  canvasTex(256, 256, (g, w) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(27, 36%, ${17 + Math.random() * 7}%)`;
      g.fillRect(0, i * 32, w, 32);
      for (let k = 0; k < 7; k++) {
        g.fillStyle = 'rgba(0,0,0,.09)';
        g.fillRect(0, i * 32 + 3 + Math.random() * 26, w, 1);
      }
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(0, i * 32, w, 2);
      g.fillRect((i * 97) % w, i * 32, 2, 32);
    }
  }, [3, 2]);
const shojiTex = () =>
  canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#efe3c6';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3b2616';
    g.lineWidth = 8;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.lineWidth = 3;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo((i * w) / 4, 0); g.lineTo((i * w) / 4, h); g.stroke(); }
    for (let j = 1; j < 6; j++) { g.beginPath(); g.moveTo(0, (j * h) / 6); g.lineTo(w, (j * h) / 6); g.stroke(); }
  }, [2, 1]);
const tatamiTex = () =>
  canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#8c9658';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(40,50,20,${0.07 + Math.random() * 0.12})`; g.fillRect(0, y, w, 1); }
    g.fillStyle = '#1d1a14';
    g.fillRect(0, 0, 10, h);
    g.fillRect(w - 10, 0, 10, h);
  });
const scrollTex = (ch) =>
  canvasTex(128, 320, (g, w, h) => {
    g.fillStyle = '#e9dcc0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a1c12';
    g.fillRect(0, 0, w, 14);
    g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#16110c';
    g.font = 'bold 92px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(ch, w / 2, h / 2 - 12);
    g.fillStyle = '#b8402a';
    g.fillRect(w / 2 + 18, h - 72, 22, 22);
  });
export const ofudaTex = () =>
  canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#f3ead4';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b8402a';
    g.lineWidth = 4;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#b8402a';
    g.font = 'bold 40px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('爆', w / 2, h / 2);
  });
export const dotTex = () =>
  canvasTex(32, 32, (g) => {
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,.5)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
  });

// ---------------- shared building parts ----------------
/** A gable roof: ridge along x, slopes falling toward +z and -z. */
export function gableRoof(parent, w, d, eaveY, rise, mat, ridgeMat) {
  const half = d / 2;
  const slope = Math.atan2(rise, half);
  const len = Math.hypot(rise, half);
  const g = new THREE.Group();
  parent.add(g);
  for (const s of [-1, 1]) {
    const m = add(g, B(w, 0.16, len), mat, 0, eaveY + rise / 2, (s * half) / 2);
    m.rotation.x = s * slope;
  }
  add(g, B(w + 0.2, 0.26, 0.32), ridgeMat, 0, eaveY + rise + 0.06, 0);
  return g;
}
export function gableEnds(parent, x, baseY, halfDepth, height, mat) {
  const tri = new THREE.Shape([new THREE.Vector2(-halfDepth, 0), new THREE.Vector2(halfDepth, 0), new THREE.Vector2(0, height)]);
  const geo = new THREE.ShapeGeometry(tri);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.y = Math.PI / 2;
    m.position.set(s * x, baseY, 0);
    m.castShadow = true;
    parent.add(m);
  }
}

// ---------------- terrain ----------------
export function terrainH(x, z) {
  const r = Math.hypot(x, z);
  const rise = THREE.MathUtils.smoothstep(r, 47, 95);
  const n = Math.sin(x * 0.06 + 1.3) * Math.cos(z * 0.05) + 0.5 * Math.sin(x * 0.13 + z * 0.1);
  return rise * (14 + n * 7);
}
function ground(scene) {
  const geo = new THREE.PlaneGeometry(280, 280, 180, 180);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const g1 = new THREE.Color(0x1b3326), g2 = new THREE.Color(0x2e4b2c), dirt = new THREE.Color(0x5b4a35), c = new THREE.Color();
  const sx = pathX(37);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainH(x, z));
    const n = 0.5 + 0.5 * Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) * Math.cos(z * 0.27);
    c.copy(g1).lerp(g2, n);
    const pd = Math.abs(x - pathX(z));
    if (z > 4 && z < 39 && pd < 2.3) c.lerp(dirt, THREE.MathUtils.smoothstep(2.3 - pd, 0, 1.2));
    const yard = Math.hypot(x, z - 6.5);
    if (yard < 5) c.lerp(dirt, THREE.MathUtils.smoothstep(5 - yard, 0, 2.5) * 0.8);
    if (z > 32 && z < 43 && Math.abs(x - sx) < 6) c.lerp(dirt, 0.45);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, std(0xffffff, { vertexColors: true, roughness: 1 }));
  m.receiveShadow = true;
  scene.add(m);
}

// ---------------- the keeper's house (the "room") ----------------
function house(scene, M) {
  const g = new THREE.Group();
  scene.add(g);
  const floor = std(0xffffff, { map: planksTex() });
  add(g, B(10, 0.1, 8), floor, 0, 0, 0, false);
  add(g, B(10.4, 0.12, 1.5), floor, 0, 0.01, 4.8, false); // engawa veranda
  const tat = std(0xffffff, { map: tatamiTex() });
  for (const x of [-3.1, -1.25, 0.6]) add(g, B(1.8, 0.04, 3.6), tat, x, 0.07, -1.7, false);

  // walls and timber frame
  add(g, B(10, 2.8, 0.2), M.plaster, 0, 1.4, -4);
  boxCol(0, -4, 10.2, 0.4);
  for (const s of [-1, 1]) {
    add(g, B(0.2, 2.8, 8), M.plaster, s * 5, 1.4, 0);
    boxCol(s * 5, 0, 0.4, 8.2);
  }
  for (const [x, z] of [[-5, -4], [5, -4], [-5, 4], [5, 4], [-1.6, 4], [1.6, 4], [0, -4], [-5, 0], [5, 0], [-2.5, -4], [2.5, -4]]) add(g, B(0.26, 2.9, 0.26), M.darkWood, x, 1.45, z);
  add(g, B(10.3, 0.22, 0.3), M.darkWood, 0, 2.82, -4);
  for (const s of [-1, 1]) add(g, B(0.3, 0.22, 8.3), M.darkWood, s * 5, 2.82, 0);

  // front: paper screens either side of the doorway (these fade when you're inside)
  const shoji = std(0xffffff, { map: shojiTex(), emissive: 0x6a4420, emissiveIntensity: 0.3, transparent: true });
  const lintel = M.darkWood.clone();
  lintel.transparent = true;
  for (const s of [-1, 1]) {
    add(g, B(3.4, 2.5, 0.08), shoji, s * 3.3, 1.3, 4);
    boxCol(s * 3.3, 4, 3.5, 0.4);
  }
  add(g, B(10.3, 0.4, 0.3), lintel, 0, 2.72, 4);

  // roof (fades away completely when you step inside: a cutaway view)
  const tile = M.tile.clone();
  tile.transparent = true;
  const ridge = M.darkWood.clone();
  ridge.transparent = true;
  const gable = M.plaster.clone();
  gable.transparent = true;
  gable.side = THREE.DoubleSide;
  const roof = gableRoof(g, 12, 10.4, 2.4, 2.0, tile, ridge);
  gableEnds(roof, 5, 2.8, 4, 1.6, gable);

  // interior
  add(g, C(0.012, 0.012, 0.5, 4), M.darkWood, 0, 2.62, -0.6, false);
  add(g, C(0.3, 0.3, 0.6, 14), glowMat(0xffa64d, 2.0), 0, 2.08, -0.6, false);
  add(g, C(0.33, 0.33, 0.06, 14), M.darkWood, 0, 2.4, -0.6, false);
  add(g, C(0.33, 0.33, 0.06, 14), M.darkWood, 0, 1.76, -0.6, false);
  const light = new THREE.PointLight(0xffa04a, 22, 13, 1.5);
  light.position.set(0, 1.9, -0.6);
  light.userData.base = 22;
  g.add(light);

  add(g, B(1.7, 0.08, 1.0), M.wood, 1.9, 0.38, 0.9); // low table
  for (const [dx, dz] of [[-0.75, -0.42], [0.75, -0.42], [-0.75, 0.42], [0.75, 0.42]]) add(g, B(0.08, 0.34, 0.08), M.darkWood, 1.9 + dx, 0.2, 0.9 + dz);
  boxCol(1.9, 0.9, 1.7, 1.0);
  add(g, new THREE.SphereGeometry(0.13, 14, 10), std(0x3a4a3c, { roughness: 0.4 }), 1.6, 0.53, 0.9); // tea pot
  for (const dx of [0.1, 0.35]) add(g, C(0.05, 0.04, 0.08, 10), std(0xd9cdb4), 1.9 + dx, 0.46, 0.75);
  for (const [x, z] of [[1.9, 0.05], [1.9, 1.75], [3.15, 0.9]]) add(g, B(0.7, 0.1, 0.7), M.cushion, x, 0.1, z);

  add(g, B(2.2, 0.25, 0.8), M.wood, -3.4, 0.17, -3.5); // tokonoma alcove
  boxCol(-3.4, -3.5, 2.2, 0.8);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.75), std(0xffffff, { map: scrollTex('CQ') }));
  sc.position.set(-3.4, 1.6, -3.88);
  g.add(sc);
  add(g, C(0.1, 0.15, 0.42, 12), M.verm, -2.75, 0.5, -3.5);

  add(g, B(1.1, 0.6, 0.65), M.darkWood, 3.8, 0.35, -3.4); // the keeper's chest
  add(g, B(1.14, 0.06, 0.69), glowMat(0xe0b25a, 1.5), 3.8, 0.56, -3.4, false);
  boxCol(3.8, -3.4, 1.2, 0.75);
  for (const dx of [0, 0.22]) { const s = add(g, C(0.03, 0.03, 1.9, 6), M.wood, 4.55 + dx, 0.95, -1.4); s.rotation.z = 0.12; }
  const futon = add(g, C(0.28, 0.28, 1.4, 12), M.futon, -4.2, 0.3, 1.8);
  futon.rotation.x = Math.PI / 2;
  boxCol(-4.2, 1.8, 0.7, 1.5);

  // two stone lanterns by the door
  mapData.buildings.push({ minX: -5, maxX: 5, minZ: -4, maxZ: 4, kind: 'house' });
  return { roof, fadeMats: [tile, ridge, gable], shoji, lintel, light };
}

function kura(scene, M, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  add(g, B(4.4, 0.9, 3.8), M.darkStone, 0, 0.45, 0);
  add(g, B(4, 2.6, 3.4), M.white, 0, 2.2, 0);
  add(g, B(1.1, 1.6, 0.1), M.darkWood, 0, 1.7, 1.75);
  add(g, B(0.5, 0.4, 0.1), M.darkWood, 1.2, 2.8, 1.72);
  add(g, B(0.5, 0.4, 0.1), M.darkWood, -1.2, 2.8, 1.72);
  gableRoof(g, 4.8, 4.4, 3.35, 1.3, M.tile, M.darkWood);
  gableEnds(g, 2, 3.5, 1.7, 1.15, M.white);
  boxCol(x, z, 4.4, 3.8);
  mapData.buildings.push({ minX: x - 2.2, maxX: x + 2.2, minZ: z - 1.9, maxZ: z + 1.9, kind: 'kura' });
}

function well(scene, M) {
  const { x, z } = mapData.well;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  add(g, C(0.85, 0.9, 0.75, 18), M.stone, 0, 0.37, 0);
  add(g, C(0.68, 0.68, 0.02, 18), std(0x08121e, { roughness: 0.15, metalness: 0.6 }), 0, 0.76, 0, false);
  for (const s of [-1, 1]) add(g, B(0.12, 2, 0.12), M.wood, s * 0.78, 1.0, 0);
  add(g, B(1.7, 0.1, 0.1), M.wood, 0, 1.85, 0);
  gableRoof(g, 2.0, 1.6, 1.95, 0.5, M.tile, M.darkWood);
  add(g, C(0.01, 0.01, 0.55, 4), M.darkWood, 0.2, 1.55, 0, false);
  add(g, C(0.14, 0.12, 0.22, 10), M.wood, 0.2, 1.2, 0);
  circCol(x, z, 1.0, 1.0);
}

function toro(scene, M, x, z, lights) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  add(g, C(0.45, 0.55, 0.25, 8), M.stone, 0, 0.12, 0);
  add(g, C(0.16, 0.2, 0.9, 8), M.stone, 0, 0.7, 0);
  add(g, B(0.7, 0.15, 0.7), M.stone, 0, 1.2, 0);
  add(g, B(0.46, 0.42, 0.46), glowMat(0xffb45a, 2.3), 0, 1.48, 0, false);
  for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) add(g, B(0.07, 0.45, 0.07), M.stone, dx, 1.48, dz);
  const cap = add(g, new THREE.ConeGeometry(0.62, 0.42, 4), M.stone, 0, 1.92, 0);
  cap.rotation.y = Math.PI / 4;
  add(g, new THREE.SphereGeometry(0.1, 8, 6), M.stone, 0, 2.18, 0);
  if (lights) {
    const l = new THREE.PointLight(0xffa857, 9, 10, 1.6);
    l.position.set(0, 1.5, 0);
    l.userData.base = 9;
    g.add(l);
    lights.push(l);
  }
  circCol(x, z, 0.5, 2.3);
  mapData.lanterns.push({ x, z });
}

export const occluders = []; // things that turn see-through when they hide the keeper
function torii(scene, M, z) {
  const x = pathX(z);
  M = { ...M, verm: M.verm.clone(), black: M.black.clone() };
  occluders.push({ x, z, w: 3.6, mats: [M.verm, M.black], o: 1 });
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  for (const s of [-1, 1]) {
    add(g, C(0.2, 0.24, 4.2, 14), M.verm, s * 2.1, 2.1, 0);
    add(g, C(0.29, 0.29, 0.4, 14), M.black, s * 2.1, 0.2, 0);
    circCol(x + s * 2.1, z, 0.35);
  }
  add(g, B(5.0, 0.24, 0.3), M.verm, 0, 3.35, 0);
  add(g, B(5.7, 0.24, 0.42), M.verm, 0, 4.02, 0);
  add(g, B(6.1, 0.18, 0.5), M.black, 0, 4.22, 0);
  add(g, B(0.5, 0.7, 0.08), M.black, 0, 3.7, 0.06);
  mapData.torii = { x, z };
}

function shrine(scene, M) {
  const z = 38.5, x = pathX(37);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  add(g, B(7, 0.5, 5.4), M.stone, 0, 0.25, 0);
  add(g, B(2.4, 0.25, 0.6), M.stone, 0, 0.12, -3.0);
  add(g, B(4.4, 2.4, 3.2), M.darkWood, 0, 1.7, 0.4);
  add(g, B(3.2, 1.8, 0.06), std(0xffffff, { map: shojiTex(), emissive: 0x8a5a20, emissiveIntensity: 0.55 }), 0, 1.5, -1.23, false);
  for (const px of [-2.0, -0.7, 0.7, 2.0]) add(g, C(0.11, 0.11, 2.6, 10), M.verm, px, 1.8, -1.55);
  const roof = gableRoof(g, 5.8, 5.0, 2.95, 1.5, M.tile, M.darkWood);
  roof.position.z = 0.3;
  const rope = add(g, new THREE.TorusGeometry(1.4, 0.07, 6, 28, Math.PI), std(0xc9a160), 0, 2.85, -1.68, false);
  rope.rotation.z = Math.PI;
  for (const px of [-0.8, 0, 0.8]) add(g, B(0.12, 0.34, 0.01), std(0xf3ead4), px, 1.32, -1.7, false);
  add(g, new THREE.SphereGeometry(0.16, 12, 10), std(0xd4a63c, { metalness: 0.7, roughness: 0.3 }), 0, 2.62, -1.72);
  add(g, C(0.03, 0.03, 1.3, 6), M.verm, 0, 1.9, -1.72, false);
  add(g, B(1.4, 0.6, 0.6), M.wood, 0, 0.8, -2.0);
  boxCol(x, z, 7, 5.4);
  mapData.shrine = { x, z };
  mapData.buildings.push({ minX: x - 3.5, maxX: x + 3.5, minZ: z - 2.7, maxZ: z + 2.7, kind: 'shrine' });
}

function pond(scene, M) {
  const { x, z, r } = mapData.pond;
  const water = new THREE.Mesh(new THREE.CircleGeometry(r, 48), std(0x0c2036, { roughness: 0.06, metalness: 0.75 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(x, 0.03, z);
  water.receiveShadow = true;
  scene.add(water);
  const refl = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.25, 1.1), transparent: true, opacity: 0.55, toneMapped: false }));
  refl.rotation.x = -Math.PI / 2;
  refl.scale.set(1, 1.7, 1);
  refl.position.set(x - 1.4, 0.04, z - 1.2);
  scene.add(refl);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, rad = r + rr(0, 0.35), s = rr(0.25, 0.5);
    const m = add(scene, new THREE.DodecahedronGeometry(s, 0), M.stone, x + Math.cos(a) * rad, s * 0.3, z + Math.sin(a) * rad);
    m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    m.scale.y = 0.6;
  }
  const pad = std(0x2f5a2e, { side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2, rad = rand() * r * 0.8;
    const m = add(scene, new THREE.CircleGeometry(0.32, 14, 0.4, 5.6), pad, x + Math.cos(a) * rad, 0.05, z + Math.sin(a) * rad, false);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rand() * 6;
    if (i % 3 === 0) add(scene, new THREE.SphereGeometry(0.09, 8, 6), glowMat(0xf2a3c0, 1.2), m.position.x, 0.12, m.position.z, false);
  }
  circCol(x, z, r - 0.2);
}

// ---------------- trees, grass, rocks ----------------
const TREE_GEO = {
  trunk: C(0.12, 0.2, 2.2, 7),
  c1: new THREE.ConeGeometry(1.5, 1.9, 8),
  c2: new THREE.ConeGeometry(1.15, 1.6, 8),
  c3: new THREE.ConeGeometry(0.75, 1.3, 8),
  blob: new THREE.IcosahedronGeometry(1, 0),
};
const KINDS = [
  { kind: 'pine', w: 0.58, cols: [0x1d3a2a, 0x23432f, 0x1a3326] },
  { kind: 'maple', w: 0.24, cols: [0x8c2b1e, 0xa3402a, 0x7a2a1c] },
  { kind: 'sakura', w: 0.18, cols: [0xd88aa6, 0xe7a3b9] },
];
function pickKind(kinds) {
  let r = rand();
  for (const k of kinds) { if ((r -= k.w) <= 0) return k; }
  return kinds[0];
}
export function tree(scene, M, x, z, collide, y = terrainH(x, z), kinds = KINDS) {
  const k = pickKind(kinds);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rand() * 6;
  const s = rr(0.85, 1.35);
  g.scale.setScalar(s);
  scene.add(g);
  add(g, TREE_GEO.trunk, M.bark, 0, 1.1, 0);
  const leaf = std(pick(k.cols), { roughness: 0.9 });
  if (k.kind === 'pine') {
    add(g, TREE_GEO.c1, leaf, 0, 2.3, 0);
    add(g, TREE_GEO.c2, leaf, 0, 3.1, 0);
    add(g, TREE_GEO.c3, leaf, 0, 3.8, 0);
  } else {
    for (const [bx, by, bz, bs] of [[0, 2.7, 0, 1.25], [0.7, 2.3, 0.3, 0.85], [-0.6, 2.4, -0.4, 0.9], [0.1, 3.3, -0.2, 0.8]]) add(g, TREE_GEO.blob, leaf, bx, by, bz).scale.setScalar(bs);
  }
  if (collide) {
    circCol(x, z, 0.35 * s);
    mapData.trees.push({ x, z });
  }
  return { x, z, w: 3, mats: [leaf], o: 1 };
}

/** Places nothing on the path, in the house, the yard, the pond, or the shrine grounds. */
export function openGround(x, z) {
  if (Math.hypot(x, z) > 43) return false;
  if (x > -7.5 && x < 7.5 && z > -6.5 && z < 9) return false;
  if (z > 2 && z < 43 && Math.abs(x - pathX(z)) < 3.6) return false;
  if (Math.hypot(x - mapData.pond.x, z - mapData.pond.z) < 6.6) return false;
  if (Math.abs(x - 13) < 4.6 && Math.abs(z + 7) < 4.2) return false;
  if (Math.hypot(x - mapData.well.x, z - mapData.well.z) < 2.6) return false;
  if (z > 33 && Math.abs(x - pathX(37)) < 6.5) return false;
  return true;
}

// ---------------- build it all ----------------
export function buildVillage(scene) {
  mapData.roads = [{ pts: Array.from({ length: 33 }, (_, i) => [pathX(4 + i), 4 + i]), w: 3 }];
  mapData.water = [mapData.pond];
  const M = {
    stone: std(0x6e6b64, { roughness: 1 }),
    darkStone: std(0x3a3833, { roughness: 1 }),
    darkWood: std(0x2a1a10),
    wood: std(0x4a3020),
    bark: std(0x3a2a1e, { roughness: 1 }),
    plaster: std(0xd2c5a8),
    white: std(0xe6e0d2),
    verm: std(0xc23b22, { roughness: 0.55 }),
    black: std(0x15120f),
    tile: std(0x2b303c, { roughness: 0.6, metalness: 0.15 }),
    cushion: std(0x8e2f22),
    futon: std(0x3c4f7a),
  };
  const lights = [];

  ground(scene);
  const H = house(scene, M);
  lights.push(H.light);
  kura(scene, M, 13, -7);
  well(scene, M);
  pond(scene, M);
  torii(scene, M, 24);
  shrine(scene, M);

  // stepping stones up the shrine path
  for (let z = 5.7; z < 35; z += 1.3) {
    const s = add(scene, C(0.42, 0.46, 0.08, 9), M.stone, pathX(z) + rr(-0.25, 0.25), 0.04, z, false);
    s.scale.set(rr(0.85, 1.15), 1, rr(0.75, 1));
    s.rotation.y = rand() * 3;
  }
  // stone lanterns: four light the way, the rest just glow
  toro(scene, M, -2.3, 6.4, null);
  toro(scene, M, 2.3, 6.4, lights);
  toro(scene, M, pathX(12) - 2.4, 12, lights);
  toro(scene, M, pathX(18) + 2.4, 18, null);
  toro(scene, M, pathX(21) - 2.4, 21, lights);
  toro(scene, M, pathX(28) + 2.4, 28, null);
  toro(scene, M, pathX(33) - 2.6, 33, lights);
  toro(scene, M, pathX(33) + 2.6, 33, null);

  // the village trees (with collision) and the forest on the hills (scenery)
  const trees = occluders;
  for (let tries = 0; mapData.trees.length < 64 && tries < 3000; tries++) {
    const x = rr(-43, 43), z = rr(-43, 43);
    if (!openGround(x, z) || Math.hypot(x, z) < 11) continue;
    if (mapData.trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 10)) continue;
    trees.push(tree(scene, M, x, z, true));
  }
  for (let i = 0; i < 95; i++) {
    const a = rand() * Math.PI * 2, r = rr(47, 88);
    tree(scene, M, Math.sin(a) * r, Math.cos(a) * r, false);
  }

  // grass tufts (one instanced draw)
  const gGeo = new THREE.ConeGeometry(0.06, 0.42, 3);
  gGeo.translate(0, 0.21, 0);
  const GN = 2600;
  const grass = new THREE.InstancedMesh(gGeo, std(0xffffff, { roughness: 1 }), GN);
  const d = new THREE.Object3D(), col = new THREE.Color();
  for (let k = 0; k < GN; ) {
    const x = rr(-44, 44), z = rr(-44, 44);
    if (!openGround(x, z)) continue;
    d.position.set(x, 0, z);
    d.rotation.set(rr(-0.25, 0.25), rand() * 3, rr(-0.25, 0.25));
    d.scale.setScalar(rr(0.6, 1.5));
    d.updateMatrix();
    grass.setMatrixAt(k, d.matrix);
    grass.setColorAt(k, col.setHSL(rr(0.24, 0.32), 0.42, rr(0.14, 0.24)));
    k++;
  }
  grass.receiveShadow = true;
  scene.add(grass);

  for (let i = 0; i < 26; i++) {
    const x = rr(-42, 42), z = rr(-42, 42);
    if (!openGround(x, z)) continue;
    const s = rr(0.3, 0.9);
    const m = add(scene, new THREE.DodecahedronGeometry(s, 0), M.stone, x, s * 0.35, z);
    m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    m.scale.y = 0.7;
    if (s > 0.55) circCol(x, z, s * 0.9, s * 1.1);
  }

  // ---------------- sky ----------------
  const mount = new THREE.MeshBasicMaterial({ color: 0x141c33, fog: false });
  const mount2 = new THREE.MeshBasicMaterial({ color: 0x0f1628, fog: false });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rr(-0.1, 0.1), r = rr(170, 190), h = rr(34, 66);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rr(34, 52), h, 6), i % 2 ? mount : mount2);
    m.position.set(Math.sin(a) * r, h / 2 - 6, Math.cos(a) * r);
    scene.add(m);
  }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(8, 28, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.52, 1.3), fog: false, toneMapped: false }));
  moon.position.set(-90, 95, -200);
  scene.add(moon);
  const SN = 1400, sp = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) {
    const a = rand() * Math.PI * 2, e = rr(0.08, 1.4), R = 380;
    sp[i * 3] = Math.cos(a) * Math.cos(e) * R;
    sp[i * 3 + 1] = Math.sin(e) * R;
    sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * R;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })));

  // fireflies
  const FN = 150, fp = new Float32Array(FN * 3), fb = [];
  for (let i = 0; i < FN; i++) {
    const a = rand() * Math.PI * 2, r = rr(6, 42);
    fb.push([Math.sin(a) * r, rr(0.4, 2.4), Math.cos(a) * r, rand() * 10]);
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const flies = new THREE.Points(fg, new THREE.PointsMaterial({ color: new THREE.Color(0xd8ff7a).multiplyScalar(2.2), map: dotTex(), size: 0.32, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  flies.frustumCulled = false;
  scene.add(flies);

  let fade = 1;
  return {
    isInside: (x, z) => x > -5 && x < 5 && z > -4 && z < 4.2,
    spawn: new THREE.Vector3(0, 0, 8.5),
    yaw: 0,
    zoneAt,
    titleCam: { x: 0, z: 6, r: 34, h: 9, lookY: 4 },
    minimap: { cx: 0, cz: 0, ext: 46 },
    theme: { bg: 0x0a0f1e, fog: 0x0c1324, fogD: 0.017, sky: 0x5a6c9a, ground: 0x141a12, hemiI: 0.6, sun: 0xa9bcff, sunI: 1.25, exposure: 1.15, bloom: 0.75, bloomT: 0.82 },
    clamp(p) {
      const d = Math.hypot(p.x, p.z);
      if (d > PLAY_RADIUS) { p.x *= PLAY_RADIUS / d; p.z *= PLAY_RADIUS / d; }
    },
    randomPoint() {
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 28;
        const x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (openGround(x, z)) return new THREE.Vector3(x, 0, z);
      }
      return new THREE.Vector3(0, 0, 14);
    },
    update(t, dt, inside, px, pz, cx, cz) {
      fade += ((inside ? 0 : 1) - fade) * Math.min(1, dt * 5);
      for (const m of H.fadeMats) m.opacity = fade;
      H.roof.visible = fade > 0.02;
      H.shoji.opacity = H.lintel.opacity = 0.28 + 0.72 * fade;
      lights.forEach((l, i) => (l.intensity = l.userData.base * (0.88 + 0.08 * Math.sin(t * 9 + i * 1.7) + 0.04 * Math.sin(t * 23 + i))));
      for (let i = 0; i < FN; i++) {
        const [x, y, z, p] = fb[i];
        fp[i * 3] = x + Math.sin(t * 0.5 + p) * 0.8;
        fp[i * 3 + 1] = y + Math.sin(t * 1.3 + p * 2) * 0.35;
        fp[i * 3 + 2] = z + Math.cos(t * 0.4 + p) * 0.8;
      }
      fg.attributes.position.needsUpdate = true;
      fadeOccluders(dt, inside, px, pz, cx, cz);
    },
  };
}

/** Names the place the keeper is standing in (for the banner and the minimap). */
export function zoneAt(x, z) {
  if (x > -5 && x < 5 && z > -4 && z < 4.2) return { id: 'house', jp: '守の家', en: "The Keeper's House" };
  if (Math.hypot(x - mapData.pond.x, z - mapData.pond.z) < 8) return { id: 'pond', jp: '月池', en: 'Moon Pond' };
  if (z > 32) return { id: 'shrine', jp: '檜神社', en: 'Hinoki Shrine' };
  if (z > 18 && Math.abs(x - pathX(z)) < 8) return { id: 'path', jp: '参道', en: 'The Shrine Path' };
  if (Math.hypot(x - 13, z + 7) < 7) return { id: 'kura', jp: '蔵', en: 'The Old Storehouse' };
  return { id: 'village', jp: '檜村', en: 'Hinoki Village' };
}

/** Clears everything the previous map registered (colliders, occluders, minimap data). */
export function resetWorld() {
  colliders.length = 0;
  occluders.length = 0;
  Object.assign(mapData, { trees: [], lanterns: [], buildings: [], roads: [], rects: [], water: [], torii: null, shrine: null });
  seed = 1115;
}

/** Trees (and the torii) between the camera and the player turn see-through. */
export function fadeOccluders(dt, inside, px, pz, cx, cz) {
  const sx = cx - px, sz = cz - pz, L2 = sx * sx + sz * sz || 1;
  for (const tr of occluders) {
    const t = ((tr.x - px) * sx + (tr.z - pz) * sz) / L2;
    const lat = Math.abs((tr.x - px) * sz - (tr.z - pz) * sx) / Math.sqrt(L2);
    const occ = !inside && t > 0.04 && t < 1.15 && lat < tr.w * 0.75;
    tr.o += ((occ ? 0.22 : 1) - tr.o) * Math.min(1, dt * 6);
    for (const m of tr.mats) {
      m.opacity = tr.o;
      m.transparent = tr.o < 0.98;
      m.depthWrite = tr.o >= 0.98;
    }
  }
}
