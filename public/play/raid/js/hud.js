// The heads-up display: operator card, health and stamina, objective and level
// progress, boss bar, crosshair, damage numbers, banners and toasts.
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const v3 = new THREE.Vector3();
const vsize = () => window.raidView?.() ?? { w: innerWidth, h: innerHeight };

export class HUD {
  constructor(camera) {
    this.camera = camera;
    this.e = {
      hp: $('#hp i'), hpT: $('#hp span'), ki: $('#ki i'), kiT: $('#ki span'), face: $('#op-face'), name: $('#op-name'), role: $('#op-role'),
      wtag: $('#wtag'), wname: $('#wname'), ammo: $('#ammo'), dots: [...document.querySelectorAll('#wdots i')], bombs: $('#bombs'), dashCd: $('#b-dash .cd'),
      lvl: $('#obj-level'), obj: $('#obj-text'), left: $('#obj-left'), prog: $('#prog'), progFill: $('#prog i'), progMe: $('#prog b'),
      popups: $('#popups'), toasts: $('#toasts'), banner: $('#banner'), boss: $('#bossbar'), bossFill: $('#bossbar i'),
      hurt: $('#hurt'), xhair: $('#xhair'), score: $('#score'),
    };
    this.len = 1;
  }
  project(p) {
    v3.copy(p).project(this.camera);
    const { w, h } = vsize();
    return { x: ((v3.x + 1) / 2) * w, y: ((1 - v3.y) / 2) * h, on: v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1 };
  }
  pop(p, text, cls = '') {
    const s = this.project(p);
    if (!s.on || this.e.popups.childElementCount > 40) return;
    const d = document.createElement('div');
    d.className = 'pop ' + cls;
    d.textContent = text;
    d.style.left = s.x + (cls === 'kill' ? 0 : Math.random() * 30 - 15) + 'px';
    d.style.top = s.y + 'px';
    this.e.popups.append(d);
    setTimeout(() => d.remove(), 950);
  }
  toast(text, kind = '') {
    const t = this.e.toasts;
    if (t.lastChild?.textContent === text) return;
    while (t.childElementCount >= 3) t.firstChild.remove();
    const d = document.createElement('div');
    d.className = 'toast ' + kind;
    d.textContent = text;
    t.append(d);
    setTimeout(() => d.remove(), 2700);
  }
  banner(title, sub) {
    const a = this.e.banner;
    a.innerHTML = `<b>${title}</b><span>${sub}</span>`;
    a.classList.remove('show');
    void a.offsetWidth;
    a.classList.add('show');
  }
  marker(kind) {
    const x = this.e.xhair;
    x.classList.remove('hit', 'kill');
    void x.offsetWidth;
    x.classList.add(kind);
  }
  crosshair(show, x, y, spread, locked, visible) {
    const el = this.e.xhair;
    el.hidden = !show || !visible;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.setProperty('--s', 7 + spread * 18 + 'px');
    el.classList.toggle('lock', locked);
  }
  hurt(k) { this.e.hurt.style.opacity = k.toFixed(2); }
  setLevel(i, name, world) {
    this.e.lvl.textContent = `Level ${i + 1} · ${name}`;
    this.len = world.exitZ;
    this.e.prog.querySelectorAll('u').forEach((u) => u.remove());
    for (const g of world.gates) {
      const u = document.createElement('u');
      u.style.left = (g.z / this.len) * 100 + '%';
      this.e.prog.append(u);
    }
  }
  update(P, W, op, waves, aliveN) {
    const e = this.e;
    e.hp.style.width = (P.hp / P.maxHp) * 100 + '%';
    e.hpT.textContent = `${Math.ceil(P.hp)} / ${P.maxHp}`;
    e.ki.style.width = (P.ki / P.maxKi) * 100 + '%';
    e.kiT.textContent = `Stamina ${Math.floor(P.ki)}`;
    if (e.name.textContent !== op.name || (op.face && e.face.getAttribute('src') !== op.face)) { e.name.textContent = op.name; e.role.textContent = op.role; if (op.face) e.face.src = op.face; }
    e.wtag.textContent = W.tag;
    e.wname.textContent = W.name;
    e.ammo.textContent = P.reload > 0 ? 'Reloading…' : `${P.ammo[P.weapon]} / ${W.clip}`;
    e.dots.forEach((d, i) => d.classList.toggle('on', i === P.weapon));
    e.bombs.textContent = P.bombs;
    e.dashCd.style.setProperty('--cd', Math.max(0, (1 - P.ki / P.dashCost) * 100) + '%');
    const k = waves.findIndex((w) => !w.cleared);
    if (k < 0) { e.obj.textContent = 'Reach the exit'; e.left.textContent = 'All sections clear'; }
    else if (!waves[k].started) { e.obj.textContent = `Push forward · section ${k + 1} of ${waves.length}`; e.left.textContent = ''; }
    else { e.obj.textContent = waves[k].boss ? 'Defeat the Warden' : `Clear section ${k + 1} of ${waves.length}`; e.left.textContent = `${aliveN + waves[k].pending.length} raiders left`; }
    const p = Math.min(1, Math.max(0, P.pos.z / this.len));
    e.progFill.style.width = p * 100 + '%';
    e.progMe.style.left = p * 100 + '%';
    e.score.textContent = P.score.toLocaleString();
  }
  boss(b, show) {
    this.e.boss.hidden = !show;
    if (show) this.e.bossFill.style.width = Math.max(0, (b.hp / b.maxHp) * 100) + '%';
  }
}
