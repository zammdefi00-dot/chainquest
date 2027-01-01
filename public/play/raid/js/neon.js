// The neon outdoor look: a synthwave sky with a striped sun, an endless dark grid
// floor, floating slabs, glowing palms and light beams. No image or model files.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// its own random numbers, so the scenery never changes where cover is placed
let seed = 4242;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rand() * (b - a);

// Every level uses the same scenery with its own colours. Ahead is +z and screen right is -x.
//   sky: horizon, low, middle and top colours; cloud: tint added by clouds
//   sun: bottom and top colours, at: direction, size: radius; hill: far hills
//   grid: pulsing floor lines; shine: the sun's glow on the floor
export const NEON = {
  sunset: { sky: [[0.85, 0.02, 0.36], [0.45, 0.03, 0.46], [0.13, 0.01, 0.5], [0.06, 0.005, 0.32]], cloud: [0.22, 0.03, 0.2],
    sun: [[0.95, 0.05, 0.34], [0.95, 0.2, 0.3]], at: [-0.36, 0.2, 1], size: 0.11, hill: [0.5, 0.012, 0.3], line: [1, 0.45, 0.8],
    grid: [1, 0.03, 0.42], shine: [0.55, 0.03, 0.27], floor: 0x4a4654, slab: 0x5e2c58, slab2: 0x8a1466, palm: 0xc84aff, beam: [1, 0.55, 0.12], strip: 0xff2a9a },
  midnight: { sky: [[0.02, 0.42, 0.72], [0.05, 0.13, 0.62], [0.08, 0.02, 0.4], [0.02, 0.004, 0.18]], cloud: [0.02, 0.14, 0.24],
    sun: [[0.75, 0.05, 0.6], [0.35, 0.5, 0.95]], at: [0.42, 0.27, 1], size: 0.085, hill: [0.02, 0.1, 0.34], line: [0.4, 0.85, 1],
    grid: [0.02, 0.5, 1], shine: [0.12, 0.13, 0.5], floor: 0x434a5c, slab: 0x26406e, slab2: 0x1470a0, palm: 0xff4ac8, beam: [0.25, 0.8, 1], strip: 0x2ac0ff },
  ember: { sky: [[1.0, 0.2, 0.03], [0.68, 0.035, 0.1], [0.26, 0.012, 0.24], [0.08, 0.004, 0.16]], cloud: [0.3, 0.07, 0.03],
    sun: [[0.95, 0.08, 0.08], [1.0, 0.42, 0.07]], at: [-0.12, 0.17, 1], size: 0.16, hill: [0.42, 0.02, 0.06], line: [1, 0.6, 0.3],
    grid: [1, 0.13, 0.01], shine: [0.6, 0.09, 0.03], floor: 0x524648, slab: 0x6a2e2c, slab2: 0xa0341c, palm: 0xff5a7a, beam: [1, 0.4, 0.08], strip: 0xff5a1e },
  aurora: { sky: [[0.02, 0.55, 0.36], [0.02, 0.2, 0.36], [0.1, 0.02, 0.38], [0.04, 0.004, 0.2]], cloud: [0.02, 0.42, 0.22],
    sun: [[0.02, 0.6, 0.45], [0.5, 0.85, 0.25]], at: [-0.42, 0.24, 1], size: 0.1, hill: [0.01, 0.16, 0.18], line: [0.5, 1, 0.8],
    grid: [0.02, 1, 0.4], shine: [0.04, 0.42, 0.22], floor: 0x434e50, slab: 0x1e5450, slab2: 0x14805c, palm: 0xb45aff, beam: [0.5, 1, 0.3], strip: 0x2affa0 },
  eclipse: { sky: [[0.62, 0.02, 0.26], [0.24, 0.012, 0.36], [0.05, 0.004, 0.2], [0.012, 0.001, 0.07]], cloud: [0.14, 0.01, 0.16],
    sun: [[0.75, 0.01, 0.1], [0.95, 0.05, 0.12]], at: [0, 0.24, 1], size: 0.2, hill: [0.22, 0.004, 0.16], line: [1, 0.3, 0.6],
    grid: [0.6, 0.08, 1], shine: [0.5, 0.015, 0.14], floor: 0x423c50, slab: 0x40265e, slab2: 0x701a78, palm: 0xff4a90, beam: [1, 0.3, 0.5], strip: 0xb45aff },
};

const vec = (a) => new THREE.Vector3(...a);

function sky(N, sun) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { uT: { value: 0 }, uSun: { value: sun }, uSize: { value: N.size }, uSky: { value: N.sky.map(vec) }, uDisc: { value: N.sun.map(vec) }, uCloud: { value: vec(N.cloud) }, uHill: { value: vec(N.hill) }, uLine: { value: vec(N.line) } },
    vertexShader: `varying vec3 vD;
      void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }`,
    fragmentShader: `varying vec3 vD; uniform float uT, uSize; uniform vec3 uSun, uSky[4], uDisc[2], uCloud, uHill, uLine;
      float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float ridge(float a, float n) { float x = a * n, i = floor(x), f = fract(x); return mix(h1(mod(i, n * 2.0)), h1(mod(i + 1.0, n * 2.0)), f); }
      void main() {
        vec3 d = normalize(vD);
        float y = max(d.y, 0.0);
        vec3 c = mix(uSky[0], uSky[1], smoothstep(0.0, 0.13, y));
        c = mix(c, uSky[2], smoothstep(0.08, 0.4, y));
        c = mix(c, uSky[3], smoothstep(0.4, 1.0, y));
        // thin clouds and stars
        float cl = n3(d * vec3(3.0, 9.0, 3.0) + uT * 0.01) * 0.6 + n3(d * vec3(8.0, 22.0, 8.0)) * 0.4;
        c += uCloud * smoothstep(0.5, 0.9, cl) * smoothstep(0.04, 0.3, y);
        vec3 sp = d * 90.0, sc = floor(sp);
        float s = h3(sc);
        float tw = 0.6 + 0.4 * sin(uT * 2.0 + s * 900.0);
        c += vec3(1.0, 0.8, 1.0) * step(0.9965, s) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5)) * tw * smoothstep(0.1, 0.35, y);
        // striped sun, fading out toward its lower edge
        vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), uSun)), u = cross(uSun, r);
        vec2 q = vec2(dot(d, r), dot(d, u)) / uSize;
        float front = step(0.0, dot(d, uSun)), l = length(q);
        float disc = smoothstep(1.0, 0.985, l) * front;
        float gap = smoothstep(0.25, -0.85, q.y);
        float line = smoothstep(gap * 0.75, gap * 0.75 + 0.06, abs(fract(q.y * 5.5) - 0.5) * 2.0);
        float stripes = q.y > 0.25 ? 1.0 : line;
        c = mix(c, mix(uDisc[0], uDisc[1], smoothstep(-0.8, 0.9, q.y)), disc * stripes * smoothstep(-1.05, -0.5, q.y));
        c += uDisc[0] * 0.75 * exp(-l * 1.5) * front * 0.45;
        // far hills and a bright line on the horizon
        float a = atan(d.x, d.z) / 3.14159265 + 1.0;
        float hill = 0.006 + 0.022 * ridge(a, 34.0) * ridge(a + 0.3, 9.0) + 0.006 * ridge(a, 120.0);
        c = mix(c, uHill, smoothstep(hill + 0.0015, hill, d.y) * 0.75);
        c += uLine * exp(-abs(d.y) * 420.0) * 0.8;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat);
  m.frustumCulled = false;
  m.renderOrder = -100;
  return m;
}

function floor(len, N, sun) {
  const mat = new THREE.MeshStandardMaterial({ color: N.floor, roughness: 0.6, metalness: 0.1 });
  const uT = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT;
    sh.uniforms.uSun = { value: sun };
    sh.uniforms.uGrid = { value: vec(N.grid) };
    sh.uniforms.uShine = { value: vec(N.shine) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uT; uniform vec3 uSun, uGrid, uShine;
      float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec2 g = vW.xz / 2.0, w = fwidth(g) + 1e-4, e = abs(fract(g - 0.5) - 0.5);
        vec2 ln = (1.0 - smoothstep(vec2(0.008), vec2(0.008) + w * 1.3, e)) * clamp(0.05 / w, 0.0, 1.0);
        // tiles differ slightly, seams are dark, and some seams carry a pulse of light
        diffuseColor.rgb *= 0.86 + 0.28 * hh(floor(g));
        diffuseColor.rgb *= 1.0 - 0.75 * max(ln.x, ln.y);
        vec2 n = floor(g + 0.5), c = floor(g);
        float lx = step(0.8, hh(vec2(n.x, floor(c.y / 3.0)))), lz = step(0.8, hh(vec2(floor(c.x / 3.0), n.y) + 40.0));
        float pulse = 0.55 + 0.45 * sin(uT * 1.6 - (vW.x + vW.z) * 0.35);
        vec3 V = vW - cameraPosition; float dist = length(V.xz);
        totalEmissiveRadiance += uGrid * (ln.x * lx + ln.y * lz) * pulse * 1.3 * exp(-dist * 0.018);
        // the sun's glow running toward the camera
        float al = max(dot(normalize(V.xz), normalize(uSun.xz)), 0.0);
        totalEmissiveRadiance += uShine * (pow(al, 90.0) * 0.6 + pow(al, 14.0) * 0.14) * smoothstep(2.0, 22.0, dist) * (0.8 + 0.4 * hh(floor(g) + 9.0));
      }`);
  };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.z = len / 2;
  m.receiveShadow = true;
  return { mesh: m, uT };
}

function palmGeo() {
  const trunk = new THREE.CylinderGeometry(0.07, 0.15, 4.4, 6, 6);
  trunk.translate(0, 2.2, 0);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (p.getY(i) / 4.4) ** 2 * 0.7);
  const parts = [trunk];
  for (let k = 0; k < 9; k++) {
    const leaf = new THREE.PlaneGeometry(0.5, 2, 2, 6), q = leaf.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const s = (q.getY(i) + 1) / 2, x = q.getX(i) * Math.sin(Math.PI * (0.12 + s * 0.88));
      q.setXYZ(i, x, 0.75 * s - 1.55 * s * s - Math.abs(x) * 0.5, s * 1.9);
    }
    leaf.rotateY((k / 9) * Math.PI * 2 + (k % 2) * 0.2);
    leaf.translate(0.7, 4.4, 0);
    parts.push(leaf);
  }
  const out = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return out;
}

const dummy = new THREE.Object3D();
function scatter(g, geo, mat, n, place) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  for (let i = 0; i < n; i++) {
    dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    place(dummy, i);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  }
  g.add(m);
  return m;
}

/** Honeycomb, like a shield, for the energy gates. hex: its main colour. */
export function hexTexture(w, h, hex) {
  const main = new THREE.Color(hex), pale = main.clone().lerp(new THREE.Color(0xffffff), 0.45);
  const css = (k, a) => `rgba(${k.getStyle().slice(4, -1)},${a})`;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round((1024 * h) / w);
  const x = c.getContext('2d'), r = 1024 / w * 0.62, sx = r * 1.5, sy = r * Math.sqrt(3);
  for (let i = 0; i * sx < c.width + r; i++) for (let j = 0; j * sy < c.height + sy; j++) {
    const cx = i * sx, cy = j * sy + (i % 2 ? sy / 2 : 0), v = rand();
    x.beginPath();
    for (let k = 0; k < 6; k++) x.lineTo(cx + Math.cos((k * Math.PI) / 3) * r, cy + Math.sin((k * Math.PI) / 3) * r);
    x.closePath();
    x.fillStyle = css(main, v > 0.72 ? 0.5 : 0.1);
    x.fill();
    x.strokeStyle = v > 0.6 ? css(main, 0.95) : css(pale, 0.75);
    x.lineWidth = 3.5;
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Everything around the fighting lane. Nothing here collides. Returns update(t). */
export function buildNeon(g, len, half, N) {
  seed = 4242 + len * 7 + half;
  const sun = vec(N.at).normalize();
  const dome = sky(N, sun), fl = floor(len, N, sun);
  g.add(dome, fl.mesh);

  // low glowing kerbs mark the edge of the lane
  const kerbM = new THREE.MeshStandardMaterial({ color: 0x1c1524, roughness: 0.5 }), stripM = new THREE.MeshBasicMaterial({ color: new THREE.Color(N.strip).multiplyScalar(1.8) });
  const kerb = (x, z, w, d) => {
    const a = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), kerbM), b = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.1, w - 0.4), 0.05, Math.max(0.1, d - 0.4)), stripM);
    a.position.set(x, 0.15, z);
    b.position.set(x, 0.32, z);
    g.add(a, b);
  };
  for (const s of [-1, 1]) kerb(s * (half + 0.2), len / 2 + 0.5, 0.5, len + 6);
  for (const z of [-2.4, len + 3.4]) kerb(0, z, half * 2 + 0.9, 0.5); // the two ends, seen when you turn round

  const side = () => (rand() < 0.5 ? -1 : 1);
  const off = (near, far) => side() * (half + near + rand() ** 1.6 * far); // denser close to the lane
  const along = () => rr(-90, len + 260);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const slab = (o) => {
    const x = off(7, 210);
    o.position.set(x, rr(0.4, 1.6 + Math.min(6, Math.abs(x) * 0.05)), along());
    o.scale.set(rr(2, 8), rr(0.4, 1.3), rr(2, 9));
  };
  scatter(g, box, new THREE.MeshStandardMaterial({ color: N.slab, roughness: 0.7 }), 420, slab);
  scatter(g, box.clone(), new THREE.MeshStandardMaterial({ color: N.slab2, emissive: new THREE.Color(N.slab2).multiplyScalar(0.4), roughness: 0.5, transparent: true, opacity: 0.8 }), 130, slab);

  scatter(g, palmGeo(), new THREE.MeshBasicMaterial({ color: new THREE.Color(N.palm).multiplyScalar(0.95), side: THREE.DoubleSide }), 110, (o, i) => {
    // the first few line the lane, the rest are scattered
    if (i < 14) o.position.set((i % 2 ? 1 : -1) * (half + rr(2.5, 5)), 0, 8 + i * (len / 14));
    else o.position.set(off(6, 150), 0, along());
    o.rotation.y = rand() * 6.28;
    o.scale.setScalar(rr(0.8, 1.35));
  });

  const beams = [];
  for (let i = 0; i < 90; i++) beams.push(i < 12 ? [(i % 2 ? -1 : 1) * (half + rr(1.8, 3)), 14 + i * (len / 12), 1] : [off(5, 170), along(), rr(0.8, 1.6)]);
  scatter(g, new THREE.CylinderGeometry(0.16, 0.22, 1, 8).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x120c18, roughness: 0.4 }), 90, (o, i) => o.position.set(beams[i][0], 0, beams[i][1]));
  // each beam fades out toward the top
  const bg = new THREE.CylinderGeometry(0.025, 0.07, 6, 6, 6, true).translate(0, 4, 0), bp = bg.attributes.position, col = new Float32Array(bp.count * 3);
  for (let i = 0; i < bp.count; i++) { const k = (1 - (bp.getY(i) - 1) / 6) ** 1.5 * 2.2; col.set(N.beam.map((c) => c * k), i * 3); }
  bg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const beamM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  scatter(g, bg, beamM, 90, (o, i) => { o.position.set(beams[i][0], 0, beams[i][1]); o.scale.y = beams[i][2]; });

  return (t) => {
    dome.material.uniforms.uT.value = t;
    fl.uT.value = t;
    beamM.opacity = 0.85 + Math.sin(t * 2.2) * 0.15;
  };
}
