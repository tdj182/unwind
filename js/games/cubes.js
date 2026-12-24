// Cube Away: turn the shape, tap blocks off along their arrows.
import * as THREE from '../../vendor/three/three.module.min.js';
import { RoundedBoxGeometry } from '../../vendor/three/RoundedBoxGeometry.js';
import { makeLevel, clearPath, cellKey, DIRS } from '../logic/cubes.js';
import { gestures, Tweens, clamp, ease, lighter, darker } from '../core/stage.js';

const PALETTES = [
  ['#ff8fa8', '#ffb45c', '#ffd75e', '#ff7f6b'],
  ['#5fb4ee', '#7f8df0', '#a88bf0', '#59cdd8'],
  ['#67c98b', '#a5d663', '#ffd75e', '#4bb9a9'],
  ['#b18cf2', '#f08fc7', '#ffb0a0', '#8a7bf0'],
  ['#ff9b73', '#f7768e', '#c879d8', '#ffc861'],
  ['#58c4c4', '#ffd166', '#ff8c7a', '#7bb0f0'],
];

function faceTexture(color) {
  const T = 256;
  const cv = document.createElement('canvas');
  cv.width = T * 3;
  cv.height = T;
  const c = cv.getContext('2d');
  c.fillStyle = color;
  c.fillRect(0, 0, T * 3, T);
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(i * T, 0);
    c.strokeStyle = lighter(color, 0.45);
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.setLineDash([17, 15]);
    c.strokeRect(30, 30, T - 60, T - 60);
    c.setLineDash([]);
    c.translate(T / 2, T / 2);
    if (i === 0) { // the arrow, pointing up the tile
      const arrow = (dy, f) => {
        c.fillStyle = f;
        c.strokeStyle = f;
        c.lineWidth = 16;
        c.lineJoin = 'round';
        c.beginPath();
        for (const [x, y] of [[0, -64], [52, -6], [19, -6], [19, 58], [-19, 58], [-19, -6], [-52, -6]]) c.lineTo(x, y + dy);
        c.closePath();
        c.fill();
        c.stroke();
      };
      arrow(7, darker(color, 0.35));
      arrow(0, '#fffdf6');
    } else { // tip and tail ends
      c.lineWidth = 15;
      c.strokeStyle = i === 1 ? '#fffdf6' : darker(color, 0.28);
      c.fillStyle = i === 1 ? '#fffdf6' : darker(color, 0.28);
      c.beginPath();
      c.arc(0, 0, i === 1 ? 40 : 24, 0, 7);
      c.stroke();
      if (i === 1) { c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); }
    }
    c.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// One rounded cube per direction, its picture turned so arrows run that way.
function blockGeometry(d) {
  const g = new RoundedBoxGeometry(0.965, 0.965, 0.965, 3, 0.13);
  const dir = new THREE.Vector3(...DIRS[d]);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new THREE.Vector3(...a));
  const p = new THREE.Vector3();
  const per = pos.count / 6;
  for (let i = 0; i < pos.count; i++) {
    const n = sides[Math.floor(i / per)];
    const along = Math.round(n.dot(dir));
    const tile = along === 0 ? 0 : along > 0 ? 1 : 2;
    const up = along === 0 ? dir : Math.abs(n.y) < 0.5 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
    const right = new THREE.Vector3().crossVectors(up, n);
    p.fromBufferAttribute(pos, i);
    const u = clamp(p.dot(right) / 0.965 + 0.5, 0.01, 0.99);
    const v = clamp(p.dot(up) / 0.965 + 0.5, 0.01, 0.99);
    uv.setXY(i, (tile + u) / 3, v);
  }
  g.clearGroups();
  return g;
}

export function start(ctx) {
  const level = makeLevel(ctx.level);
  const { cells, dirs } = level;
  let out = ctx.saved?.out?.slice() || []; // blocks taken away, in order
  let streak = 0;
  let streakAt = 0;
  let dead = false;
  let asleep = true;
  let last = 0;
  let zoom = 1;
  let spin = { x: 0, y: 0 };
  let over = false;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.domElement.className = 'board';
  ctx.stageEl.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9a9d6', 2.1));
  const sun = new THREE.DirectionalLight('#fff4de', 2.2);
  sun.position.set(-3, 6, 8);
  scene.add(sun);
  const pivot = new THREE.Group();
  scene.add(pivot);
  pivot.rotation.set(0.5, -0.65, 0);

  const mid = new THREE.Vector3();
  const box = new THREE.Box3();
  cells.forEach(c => box.expandByPoint(new THREE.Vector3(...c)));
  box.getCenter(mid);
  const radius = Math.max(...cells.map(c => new THREE.Vector3(...c).distanceTo(mid))) + 0.9;

  const colors = PALETTES[level.palette];
  const mats = colors.map(c => new THREE.MeshLambertMaterial({ map: faceTexture(c) }));
  const geos = DIRS.map((_, d) => blockGeometry(d));
  const home = i => new THREE.Vector3(...cells[i]).sub(mid);
  const meshes = cells.map((c, i) => {
    const m = new THREE.Mesh(geos[dirs[i]], mats[(c[0] + c[1] + c[2]) % mats.length]);
    m.position.copy(home(i));
    m.userData.i = i;
    pivot.add(m);
    return m;
  });
  const filled = new Set(cells.map(c => cellKey(...c)));
  for (const i of out) { filled.delete(cellKey(...cells[i])); meshes[i].visible = false; }

  const tweens = new Tweens(wake);
  function wake() {
    if (!asleep || dead) return;
    asleep = false;
    last = 0;
    requestAnimationFrame(frame);
  }
  function frame(now) {
    if (dead) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    const busy = tweens.step(dt);
    const speed = Math.abs(spin.x) + Math.abs(spin.y);
    if (speed > 0.0004 && !held) {
      turn(spin.x, spin.y);
      const drag = Math.exp(-dt * 5);
      spin.x *= drag;
      spin.y *= drag;
    }
    renderer.render(scene, camera);
    if (busy || tweens.list.length || (speed > 0.0004 && !held)) requestAnimationFrame(frame);
    else asleep = true;
  }
  const ax = new THREE.Vector3(1, 0, 0);
  const ay = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  function turn(dx, dy) {
    pivot.quaternion.premultiply(q.setFromAxisAngle(ay, dx)).premultiply(q.setFromAxisAngle(ax, dy)).normalize();
  }
  function fit() {
    const r = ctx.stageEl.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2.5));
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    const half = THREE.MathUtils.degToRad(16);
    const across = Math.atan(Math.tan(half) * Math.min(1, camera.aspect));
    camera.position.z = radius / Math.sin(across) / zoom;
    camera.updateProjectionMatrix();
    wake();
  }
  const ro = new ResizeObserver(fit);
  ro.observe(ctx.stageEl);

  const ray = new THREE.Raycaster();
  function pick(p) {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(p.x / r.width * 2 - 1, 1 - p.y / r.height * 2), camera);
    return ray.intersectObjects(meshes.filter((m, i) => m.visible && filled.has(cellKey(...cells[i]))), false)[0]?.object.userData.i;
  }

  function take(i) {
    const m = meshes[i];
    const way = new THREE.Vector3(...DIRS[dirs[i]]);
    const from = home(i);
    const room = clearPath(filled, cells[i], dirs[i], 14);
    const now = performance.now();
    if (room >= 0) {
      streak = 0;
      ctx.play('bump');
      ctx.buzz(14);
      tweens.add({ dur: 0.3, fn: ease.line, on: t => { m.position.copy(from).addScaledVector(way, Math.sin(t * Math.PI) * (room + 0.16)); }, done: () => m.position.copy(from) });
      return false;
    }
    streak = now - streakAt < 1600 ? streak + 1 : 0;
    streakAt = now;
    ctx.play('pop', streak);
    ctx.play('whoosh');
    ctx.buzz(6);
    filled.delete(cellKey(...cells[i]));
    out.push(i);
    const far = radius * 2.4 + 5;
    tweens.add({ dur: 0.55, fn: ease.in, on: t => {
      m.position.copy(from).addScaledVector(way, t * far);
      m.rotation.set(way.x * t * 3, way.y * t * 3, way.z * t * 3);
      m.scale.setScalar(1 - t * 0.5);
    }, done: () => { m.visible = false; m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.position.copy(from); } });
    ctx.progress(out.length / cells.length);
    ctx.keep({ out });
    if (filled.size === 0 && !over) { over = true; ctx.win({ wait: 650 }); }
    return true;
  }

  function openOnes() {
    return cells.map((_, i) => i).filter(i => filled.has(cellKey(...cells[i])) && clearPath(filled, cells[i], dirs[i], 14) === -1);
  }
  function hint() {
    const p = new THREE.Vector3();
    const list = openOnes().map(i => ({ i, z: p.copy(home(i)).applyQuaternion(pivot.quaternion).z })).sort((a, b) => b.z - a.z);
    if (!list.length) return;
    // of the nearest few, one that can really be seen
    const seen = list.find(({ i }) => {
      const r = renderer.domElement.getBoundingClientRect();
      const v = meshes[i].getWorldPosition(new THREE.Vector3()).project(camera);
      return pick({ x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height }) === i;
    });
    const go = () => tweens.add({ dur: 1.4, fn: ease.line, on: t => meshes[i].scale.setScalar(1 + 0.2 * Math.abs(Math.sin(t * Math.PI * 3))), done: () => meshes[i].scale.setScalar(1) });
    const i = (seen || list[0]).i;
    if (seen) return go();
    // turn that block to the front first
    const a = pivot.quaternion.clone();
    const v = home(i).applyQuaternion(a).normalize();
    const b = new THREE.Quaternion().setFromUnitVectors(v, new THREE.Vector3(0.2, 0.25, 0.95).normalize()).multiply(a);
    tweens.add({ dur: 0.5, fn: ease.inOut, on: t => pivot.quaternion.slerpQuaternions(a, b, t), done: go });
  }

  let held = false;
  const unbind = gestures(renderer.domElement, {
    down() { held = true; spin = { x: 0, y: 0 }; },
    move(p, d) {
      if (d.moved < 7) return;
      const k = 0.0085;
      spin = { x: d.dx * k, y: d.dy * k };
      turn(spin.x, spin.y);
    },
    up() { held = false; },
    cancel() { held = false; spin = { x: 0, y: 0 }; },
    tap(p) { spin = { x: 0, y: 0 }; const i = pick(p); if (i !== undefined) take(i); },
    pinch(g) { zoom = clamp(zoom * g.scale, 0.7, 2.6); turn(g.dx * 0.006, g.dy * 0.006); fit(); },
    wheel(p, dy) { zoom = clamp(zoom * Math.exp(-dy * 0.0012), 0.7, 2.6); fit(); },
  }, wake);

  ctx.progress(out.length / cells.length);
  if (ctx.level === 1 && !out.length) ctx.note('Tap a block to send it off along its arrow. Drag to turn.');
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: () => {
      const i = out.pop();
      if (i === undefined) return ctx.toast('Nothing to undo yet.');
      tweens.list = [];
      cells.forEach((c, j) => { meshes[j].position.copy(home(j)); meshes[j].rotation.set(0, 0, 0); meshes[j].scale.setScalar(1); meshes[j].visible = !out.includes(j); });
      filled.add(cellKey(...cells[i]));
      ctx.keep({ out });
      ctx.progress(out.length / cells.length);
      wake();
    } },
    { id: 'hint', icon: 'hint', label: 'Hint', run: hint },
    { id: 'fit', icon: 'fit', label: 'Center', plain: true, run: () => {
      const a = pivot.quaternion.clone();
      const b = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, -0.65, 0));
      const z = zoom;
      tweens.add({ dur: 0.4, fn: ease.inOut, on: t => { pivot.quaternion.slerpQuaternions(a, b, t); zoom = z + (1 - z) * t; fit(); } });
    } },
  ]);
  fit();

  return {
    destroy() {
      dead = true;
      ro.disconnect();
      unbind?.();
      mats.forEach(m => { m.map.dispose(); m.dispose(); });
      geos.forEach(g => g.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
    test: { step: () => { const [i] = openOnes(); return i === undefined ? false : take(i); }, left: () => filled.size, pick },
  };
}
