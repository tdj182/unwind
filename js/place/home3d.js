// Shows one room of the cottage: light by the time of day, the cat wandering.
import * as THREE from '../../vendor/three/three.module.min.js';
import { gestures, clamp, ease, Tweens } from '../core/stage.js';
import { loadModels, model, box, mat, tx, wallMaps, floorMap, basket, THINGS, WINDOWS, PERCHES } from './rooms3d.js';
import { Cat3D } from './cat3d.js';
import { ROOMS } from '../logic/place.js';

export { loadModels };

const BLOCKERS = { sitting: [['table', -0.2, 1, 1.45]], bedroom: [], kitchen: [['table', 1.4, 1.7, 2.3]], sewing: [] };

const LIGHT = {
  day: { sky: '#fff6e6', ground: '#c9a98a', hemi: 2.05, sun: '#ffecca', power: 2.8, lamp: 0.22, fire: 0.6, exposure: 1.0 },
  eve: { sky: '#7d86c9', ground: '#4b3a55', hemi: 0.8, sun: '#a9b6ff', power: 0.5, lamp: 1.8, fire: 1.15, exposure: 1.08 },
};

export class Home3D {
  constructor(el, { eve = false, coat, art = [], onPet, onTag } = {}) {
    this.el = el;
    this.on = { onPet, onTag };
    this.eve = eve;
    this.art = art;
    this.dead = false;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.domElement.className = 'board';
    el.append(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(20, 1, 1, 120);
    this.hemi = new THREE.HemisphereLight();
    this.sun = new THREE.DirectionalLight();
    this.sun.position.set(6.5, 13, 9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 5;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 32 });
    this.glow = new THREE.PointLight('#ffbf86', 0, 16, 1.2); // so an empty room is not dark
    this.glow.position.set(1, 5.2, 1);
    this.scene.add(this.hemi, this.sun, this.glow);
    this.room = new THREE.Group();
    this.scene.add(this.room);
    this.cat = new Cat3D(coat);
    this.scene.add(this.cat.group);
    this.angle = 0;
    this.tilt = 0;
    this.zoom = 1;
    this.tweens = new Tweens(() => {});
    this.things = new Map();
    this.hearts = [];
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(el);
    this.unbind = gestures(this.renderer.domElement, {
      move: (p, d) => { this.angle = clamp(this.angle - d.dx * 0.004, -0.5, 0.42); this.tilt = clamp(this.tilt + d.dy * 0.003, -0.2, 0.3); },
      pinch: g => { this.zoom = clamp(this.zoom * g.scale, 0.8, 2.4); },
      wheel: (p, dy) => { this.zoom = clamp(this.zoom * Math.exp(-dy * 0.001), 0.8, 2.4); },
      tap: p => this.tap(p),
    });
    this.light();
    this.fit();
    this.last = 0;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  light() {
    const k = this.eve ? LIGHT.eve : LIGHT.day;
    this.hemi.color.set(k.sky);
    this.hemi.groundColor.set(k.ground);
    this.hemi.intensity = k.hemi;
    this.sun.color.set(k.sun);
    this.sun.intensity = k.power;
    this.glow.intensity = this.eve ? 7 : 0;
    this.renderer.toneMappingExposure = k.exposure;
    this.room.traverse(o => { if (o.isPointLight) o.intensity = (o.userData.full ??= o.intensity) * (o.name === 'fire' ? k.fire : k.lamp); });
    if (this.sky) { this.sky.material.map = this.view(); this.sky.material.needsUpdate = true; }
  }
  setEve(v) { this.eve = v; this.light(); }

  view() {
    return tx(256, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      for (const [t, k] of this.eve ? [[0, '#1d2350'], [0.7, '#4a4a8a'], [1, '#8a6a9a']] : [[0, '#8fcdf0'], [0.75, '#d3eefa'], [1, '#fdf0cf']]) g.addColorStop(t, k);
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      if (this.eve) { c.fillStyle = '#fff6d0'; for (let i = 0; i < 30; i++) c.fillRect((i * 71) % w, (i * 37) % (h * 0.7), i % 4 ? 2 : 3, i % 4 ? 2 : 3); c.beginPath(); c.arc(180, 62, 24, 0, 7); c.fill(); c.fillStyle = '#2a2f63'; c.beginPath(); c.arc(191, 55, 20, 0, 7); c.fill(); } else { c.fillStyle = '#fff'; for (const [x, y, r] of [[60, 70, 22], [86, 62, 28], [112, 72, 20], [190, 110, 18], [212, 104, 22]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }
      c.fillStyle = this.eve ? '#2b3a55' : '#93c98a'; c.beginPath(); c.ellipse(60, h + 26, 140, 74, 0, 0, 7); c.fill();
      c.fillStyle = this.eve ? '#22304a' : '#76b47a'; c.beginPath(); c.ellipse(220, h + 34, 120, 78, 0, 0, 7); c.fill();
    });
  }

  // owned: { slotId: look }
  show(roomId, owned) {
    this.id = roomId;
    this.owned = { ...owned };
    this.colors = Object.fromEntries(ROOMS.find(r => r.id === roomId).slots.map(q => [q.id, q.looks.map(l => l.color)]));
    this.wallColors = this.colors.walls;
    this.room.clear();
    this.things.clear();
    const cream = '#f6ecd8';
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 10), [mat('#c79a6a'), mat('#c79a6a'), mat('', { map: floorMap(roomId), rough: 0.7 }), mat('#a97a4a'), mat('#c79a6a'), mat('#c79a6a')]);
    floor.position.y = -0.15;
    floor.receiveShadow = true;
    this.room.add(floor);
    const under = box(10.7, 0.42, 10.7, '#e9d6b4', -0.18, -0.72, -0.18, 0.16);
    this.room.add(under);
    this.back = this.side = null;
    this.paper(owned.walls);
    // skirting and a rail along the top
    for (const [w, h, d, x, y, z, c] of [[10, 0.36, 0.1, 0, 0, -4.95, '#fffaf0'], [0.1, 0.36, 10, -4.95, 0, 0, '#fffaf0'], [10.36, 0.2, 0.42, -0.18, 6.4, -5.17, cream], [0.42, 0.2, 10.36, -5.17, 6.4, -0.18, cream]]) this.room.add(box(w, h, d, c, x, y, z, 0.03));
    const win = WINDOWS[roomId];
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2.95, 2.7), new THREE.MeshBasicMaterial({ map: this.view() }));
    this.sky.position.set(-4.965, win.y + 1.4, win.z);
    this.sky.rotation.y = Math.PI / 2;
    this.room.add(this.sky);
    const w = model('Window_Large1', { White: '#fffaf0', Glass: '#ffffff' }, { x: -4.93, y: win.y, z: win.z, ry: Math.PI / 2, s: 1.68 });
    w.children.forEach((m, i) => { if (i === 1) m.visible = false; });
    this.room.add(w, box(0.42, 0.12, 3.4, '#fffaf0', -4.8, win.y - 0.1, win.z, 0.04));
    this.room.add(basket(...{ sitting: [2.3, -3.6], bedroom: [3.9, 3.4], kitchen: [4, -2.2], sewing: [3.9, 3] }[roomId]));
    for (const id of Object.keys(THINGS[roomId])) if (owned[id] !== undefined) this.place(id, owned[id], false);
    this.light();
    const p = this.perches();
    this.spot = p[Math.floor(Math.random() * Math.min(2, p.length))];
    this.cat.group.position.set(...this.spot.p);
    this.cat.group.rotation.y = this.spot.ry;
    this.cat.pose = 'sit';
    this.wait = 6;
    this.path = null;
  }
  perches() { return PERCHES[this.id].filter(s => !s.needs || this.owned[s.needs] !== undefined); }

  paper(look) {
    for (const m of [this.back, this.side]) if (m) this.room.remove(m);
    const color = this.wallColors?.[look];
    const face = look === undefined ? mat('#f3e9d6', { rough: 1 }) : mat('', { map: wallMaps(this.id, look, color), rough: 1 });
    const edge = mat('#f6ecd8');
    this.back = new THREE.Mesh(new THREE.BoxGeometry(10.36, 6.4, 0.36), [edge, edge, edge, edge, face, edge]);
    this.back.position.set(-0.18, 3.2, -5.18);
    this.side = new THREE.Mesh(new THREE.BoxGeometry(0.36, 6.4, 10), [face, edge, edge, edge, edge, edge]);
    this.side.position.set(-5.18, 3.2, 0);
    for (const m of [this.back, this.side]) { m.receiveShadow = true; this.room.add(m); }
  }

  place(id, look, drop = true) {
    this.owned[id] = look;
    if (id === 'walls') { this.paper(look); return; }
    const was = this.things.get(id);
    if (was) this.room.remove(was);
    const g = THINGS[this.id][id].make(look, this.colors[id][look], this.art);
    this.things.set(id, g);
    this.room.add(g);
    this.light();
    if (drop) this.tweens.add({ dur: 0.5, fn: ease.back, on: t => { g.scale.set(1, Math.max(0.01, t), 1); g.position.y = (1 - t) * 0.6 + (g.userData.y ??= g.position.y); } });
  }
  take(id) { // no longer previewed
    const was = this.things.get(id);
    if (was) this.room.remove(was);
    this.things.delete(id);
    delete this.owned[id];
    if (id === 'walls') this.paper(undefined);
  }

  fit() {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height;
    this.aim();
  }
  aim() {
    const a = Math.PI / 4 + this.angle;
    const e = 0.56 + this.tilt;
    const need = 15.6 / Math.min(1, this.camera.aspect * 0.98) / (this.camera.aspect > 1 ? 1.22 : 1);
    const d = need / 2 / Math.tan(THREE.MathUtils.degToRad(10)) / this.zoom;
    const mid = [-0.5, 2.35, -0.5];
    this.camera.position.set(mid[0] + Math.sin(a) * Math.cos(e) * d, mid[1] + Math.sin(e) * d, mid[2] + Math.cos(a) * Math.cos(e) * d);
    this.camera.lookAt(...mid);
    this.camera.far = d + 40;
    this.camera.near = Math.max(1, d - 30);
    this.camera.updateProjectionMatrix();
  }
  // where a slot's tag goes on screen, in CSS pixels
  tagAt(id) {
    const r = this.el.getBoundingClientRect();
    const a = id === 'walls' ? [2.4, 4.6, -4.9] : THINGS[this.id][id].anchor;
    const v = new THREE.Vector3(...a).project(this.camera);
    return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height };
  }

  tap(p) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(p.x / r.width * 2 - 1, 1 - p.y / r.height * 2), this.camera);
    if (ray.intersectObject(this.cat.group, true).length) { this.cat.pet(); this.love(); this.wait = Math.max(this.wait, 4); this.on.onPet?.(); return; }
    // call the cat over
    const spot = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (spot && Math.abs(spot.x) < 4.4 && Math.abs(spot.z) < 4.4 && this.cat.pose !== 'walk') this.walk({ p: [clamp(spot.x, -2.6, 4), 0, clamp(spot.z, -2.6, 4)], ry: 0.75 });
  }
  love() {
    for (let i = 0; i < 6; i++) {
      this.heart ||= new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 64, height: 64 }));
      const cv = this.heart.image;
      const c = cv.getContext('2d');
      c.fillStyle = '#f0567c';
      c.beginPath(); c.moveTo(32, 56); c.bezierCurveTo(-8, 28, 12, 2, 32, 20); c.bezierCurveTo(52, 2, 72, 28, 32, 56); c.fill();
      this.heart.needsUpdate = true;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.heart, transparent: true, depthTest: false }));
      s.position.copy(this.cat.group.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 1.4 + Math.random() * 0.3, (Math.random() - 0.5) * 0.9));
      s.userData = { t: -i * 0.13, x: (Math.random() - 0.5) * 0.6 };
      s.scale.setScalar(0.001);
      this.scene.add(s);
      this.hearts.push(s);
    }
  }
  walk(to) {
    const from = this.cat.group.position.clone();
    const end = new THREE.Vector3(...to.p);
    const pts = [from];
    // hop down first, and take the open middle of the room when crossing it
    if (from.y > 0.3) pts.push(new THREE.Vector3(from.x + (from.x < -2 ? 1.7 : 1.1), 0.02, from.z + (from.x < -2 ? 0.2 : 1.6)));
    const a = pts[pts.length - 1];
    if (Math.hypot(a.x - end.x, a.z - end.z) > 4) pts.push(new THREE.Vector3(1.9, 0.02, (a.z + end.z) / 2 * 0.5 + 0.9));
    if (end.y > 0.3) pts.push(new THREE.Vector3(end.x + (end.x < -2 ? 1.8 : 1.2), 0.02, end.z + (end.x < -2 ? 0 : 1.7)));
    pts.push(end);
    this.path = { pts, i: 0, t: 0 };
    this.spot = to;
    this.cat.pose = 'walk';
  }
  roam(dt) {
    const g = this.cat.group;
    if (this.path) {
      const { pts, i } = this.path;
      const [a, b] = [pts[i], pts[i + 1]];
      const hop = Math.abs(b.y - a.y) > 0.3;
      const long = Math.max(0.2, Math.hypot(b.x - a.x, b.z - a.z) / (hop ? 3.2 : 1.7));
      this.path.t += dt / long;
      const t = Math.min(1, this.path.t);
      g.position.lerpVectors(a, b, t);
      // round the furniture, not through it
      if (!hop) for (const [id, x, z, r] of BLOCKERS[this.id]) {
        const dx = g.position.x - x, dz = g.position.z - z, far = Math.hypot(dx, dz) || 0.01;
        if (this.owned[id] !== undefined && far < r) { g.position.x = x + dx / far * r; g.position.z = z + dz / far * r; }
      }
      if (hop) g.position.y = a.y + (b.y - a.y) * ease.inOut(t) + Math.sin(t * Math.PI) * 0.7;
      const want = Math.atan2(b.x - a.x, b.z - a.z);
      const d = Math.atan2(Math.sin(want - g.rotation.y), Math.cos(want - g.rotation.y));
      g.rotation.y += d * Math.min(1, dt * 8);
      if (t >= 1) {
        this.path.i++;
        this.path.t = 0;
        if (this.path.i >= pts.length - 1) { this.path = null; this.cat.pose = Math.random() < 0.45 ? 'lie' : 'sit'; this.wait = 7 + Math.random() * 12; }
      }
      return;
    }
    const d = Math.atan2(Math.sin(this.spot.ry - g.rotation.y), Math.cos(this.spot.ry - g.rotation.y));
    g.rotation.y += d * Math.min(1, dt * 4);
    this.wait -= dt;
    if (this.wait < 0) { const o = this.perches().filter(s => s !== this.spot); this.walk(o[Math.floor(Math.random() * o.length)]); }
  }

  loop(now) {
    if (this.dead) return;
    requestAnimationFrame(this.loop);
    if (!this.id || document.hidden) { this.last = now; return; }
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    this.step(dt, now / 1000);
  }
  step(dt, t) {
    this.tweens.step(dt);
    this.roam(dt);
    this.cat.update(dt);
    this.room.traverse(o => {
      if (o.userData.flame) { const k = 1 + Math.sin(t * 9 * (0.8 + o.userData.flame * 0.1) + o.userData.flame * 5) * 0.16 + Math.sin(t * 17 + o.userData.flame) * 0.08; o.scale.set(1, k, 1); }
      if (o.name === 'fire') o.intensity = o.userData.full * (this.eve ? LIGHT.eve : LIGHT.day).fire * (0.9 + Math.sin(t * 11) * 0.08 + Math.sin(t * 23) * 0.05);
    });
    this.hearts = this.hearts.filter(s => {
      s.userData.t += dt / 1.3;
      const q = s.userData.t;
      if (q < 0) return true;
      if (q > 1) { this.scene.remove(s); s.material.dispose(); return false; }
      s.position.y += dt * 0.95;
      s.position.x += s.userData.x * dt;
      s.scale.setScalar(0.38 * Math.sin(Math.min(1, q * 3) * 1.57));
      s.material.opacity = q > 0.6 ? 1 - (q - 0.6) / 0.4 : 1;
      return true;
    });
    this.aim();
    this.renderer.render(this.scene, this.camera);
    this.onframe?.();
  }
  // a small picture of the room, for the front page
  shot(w = 760, h = 620) {
    const r = this.renderer;
    const keep = { a: this.angle, t: this.tilt, z: this.zoom, asp: this.camera.aspect };
    Object.assign(this, { angle: 0, tilt: 0, zoom: 1.06 });
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.aim();
    r.render(this.scene, this.camera);
    // Safari cannot write webp: a jpeg with the backdrop painted in, then
    let url = r.domElement.toDataURL('image/webp', 0.82);
    if (!url.startsWith('data:image/webp')) {
      const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const c = cv.getContext('2d');
      const g = c.createRadialGradient(w / 2, h * 0.32, 10, w / 2, h * 0.32, w * 0.75);
      g.addColorStop(0, this.eve ? '#4a4f8a' : '#fff6df');
      g.addColorStop(1, this.eve ? '#1f2549' : '#f3d5b0');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.drawImage(r.domElement, 0, 0);
      url = cv.toDataURL('image/jpeg', 0.8);
    }
    Object.assign(this, { angle: keep.a, tilt: keep.t, zoom: keep.z });
    this.fit();
    return url;
  }
  destroy() {
    this.dead = true;
    this.ro.disconnect();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
