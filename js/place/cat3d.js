// The cat, built from rounded shapes with its coat painted on by position.
import * as THREE from '../../vendor/three/three.module.min.js';
import { COATS } from '../core/cat.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;

// color for a spot on the cat: part is 'body', 'head', 'leg', 'tail'
function coatColor(k, part, x, y, z, along) {
  if (k.patch) {
    if (part === 'tail') return along > 0.45 ? k.patch[1] : k.patch[0];
    const n = Math.sin(x * 5.1 + 1.2) + Math.sin(z * 3.4 + 0.6) + Math.sin(y * 4.3 + 2.1);
    if (part === 'head') return y > 0.12 && x < -0.05 ? k.patch[0] : y > 0.12 && x > 0.14 ? k.patch[1] : k.base;
    if (part === 'leg') return k.base;
    return y > 0.05 ? (n > 0.75 ? k.patch[0] : n < -0.9 ? k.patch[1] : k.base) : k.light;
  }
  if (k.points) return part === 'tail' || part === 'leg' ? (along > 0.25 ? k.dark : k.base) : part === 'head' ? (Math.hypot(x, y + 0.08) < 0.24 && z > 0.2 ? k.dark : k.base) : k.base;
  if (k.bib) return part === 'body' ? (z > 0.55 && y < 0.12 ? k.light : k.base) : part === 'leg' ? (along > 0.6 ? k.light : k.base) : part === 'tail' ? (along > 0.85 ? k.light : k.base) : k.base;
  if (k.stripes) {
    if (part === 'body') return y < -0.26 ? k.light : Math.sin(z * 11) > 0.45 && y > -0.02 ? k.dark : k.base;
    if (part === 'tail') return Math.sin(along * 24) > 0.35 ? k.dark : k.base;
    if (part === 'head') return y > 0.2 && Math.abs(Math.sin(x * 17)) > 0.86 ? k.dark : k.base;
    return along > 0.7 ? k.light : k.base;
  }
  return k.base;
}

function painted(geo, f) {
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { c.set(f(p.getX(i), p.getY(i), p.getZ(i))); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

export class Cat3D {
  constructor(coat) {
    this.group = new THREE.Group();
    this.pose = 'sit';
    this.t = Math.random() * 10;
    this.k = { sit: 1, lie: 0, walk: 0, happy: 0 };
    this.happy = 0;
    this.blink = 2;
    this.build(COATS[coat] || COATS.ginger);
  }
  build(k) {
    this.group.clear();
    const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const flat = (c, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const add = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; to.add(m); return m; };

    // everything hangs from the hips, which stay on the floor point
    this.body = new THREE.Group();
    this.group.add(this.body);
    const trunk = new THREE.SphereGeometry(1, 40, 28);
    trunk.scale(0.44, 0.42, 0.74);
    // a little heavier behind
    const tp = trunk.attributes.position;
    for (let i = 0; i < tp.count; i++) { const z = tp.getZ(i); const f = 1 + (z < 0 ? -z * 0.16 : -z * 0.12); tp.setX(i, tp.getX(i) * f); tp.setY(i, tp.getY(i) * f); }
    trunk.computeVertexNormals();
    this.trunk = add(this.body, painted(trunk, (x, y, z) => coatColor(k, 'body', x, y, z)), fur, 0, 0, 0);

    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.24, 0.6);
    this.body.add(this.neck);
    this.head = new THREE.Group();
    this.neck.add(this.head);
    const skull = new THREE.SphereGeometry(1, 40, 28);
    skull.scale(0.45, 0.39, 0.38);
    add(this.head, painted(skull, (x, y, z) => coatColor(k, 'head', x, y, z)), fur);
    const cheek = k.points ? k.dark : k.light;
    for (const s of [-1, 1]) {
      add(this.head, new THREE.SphereGeometry(0.135, 20, 16), flat(cheek, 0.95), s * 0.095, -0.13, 0.31).scale.set(1, 0.82, 0.75);
      const ear = new THREE.Group();
      ear.position.set(s * 0.27, 0.29, 0);
      ear.rotation.set(-0.12, 0, -s * 0.34);
      this.head.add(ear);
      const cone = new THREE.ConeGeometry(0.17, 0.32, 20, 1);
      cone.scale(1, 1, 0.55);
      const tint = k.points ? k.dark : k.patch ? (s < 0 ? k.patch[0] : k.patch[1]) : k.base;
      add(ear, cone, flat(tint, 0.95), 0, 0.1, 0);
      const pink = new THREE.ConeGeometry(0.1, 0.21, 16, 1);
      pink.scale(1, 1, 0.4);
      add(ear, pink, flat('#f0a3a0', 0.9), 0, 0.075, 0.065).castShadow = false;
      (this.ears ||= [])[s < 0 ? 0 : 1] = ear;
      const eye = new THREE.Group();
      eye.position.set(s * 0.175, 0.035, 0.325);
      eye.rotation.y = s * 0.36;
      this.head.add(eye);
      add(eye, new THREE.SphereGeometry(0.083, 20, 16), flat(k.eye, 0.25)).scale.set(1, 1.1, 0.5);
      add(eye, new THREE.SphereGeometry(0.056, 16, 12), flat('#171022', 0.15), 0, 0, 0.022).scale.set(0.92, 1.25, 0.6);
      add(eye, new THREE.SphereGeometry(0.019, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff' }), 0.022, 0.036, 0.058).castShadow = false;
      const shut = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 8, 16, Math.PI), flat('#241a30', 0.8));
      shut.position.set(0, -0.02, 0.05);
      eye.add(shut);
      (this.eyes ||= [])[s < 0 ? 0 : 1] = { eye, shut };
    }
    add(this.head, new THREE.SphereGeometry(0.045, 14, 10), flat('#e4808a', 0.5), 0, -0.055, 0.4).scale.set(1.25, 0.8, 0.8);

    // legs swing from the shoulders and hips
    this.legs = [];
    for (const [x, z] of [[-0.21, 0.42], [0.21, 0.42], [-0.23, -0.42], [0.23, -0.42]]) {
      const hip = new THREE.Group();
      hip.position.set(x, -0.12, z);
      this.body.add(hip);
      const g = new THREE.CapsuleGeometry(0.105, 0.42, 6, 14);
      add(hip, painted(g, (a, b, c) => coatColor(k, 'leg', a, b, c, 0.5 - b / 0.63)), fur, 0, -0.24, 0);
      const paw = new THREE.SphereGeometry(0.125, 16, 12);
      paw.scale(1, 0.7, 1.25);
      add(hip, painted(paw, (a, b, c) => coatColor(k, 'leg', a, b, c, 1)), fur, 0, -0.5, 0.04);
      this.legs.push(hip);
    }
    // tail: a chain, each bend carrying the next
    this.tail = [];
    let at = new THREE.Group();
    at.position.set(0, 0.12, -0.66);
    this.body.add(at);
    const N = 9;
    for (let i = 0; i < N; i++) {
      const g = new THREE.CapsuleGeometry(0.082 - i * 0.003, 0.13, 5, 12);
      g.rotateX(Math.PI / 2);
      add(at, painted(g, (x, y, z) => coatColor(k, 'tail', x, y, z, (i + 0.5 - z * 3) / N)), fur, 0, 0, -0.065);
      this.tail.push(at);
      const next = new THREE.Group();
      next.position.z = -0.14;
      at.add(next);
      at = next;
    }
    this.collar = add(this.neck, new THREE.TorusGeometry(0.235, 0.036, 10, 28), flat('#d9434f', 0.7), 0, -0.2, -0.06);
    this.collar.rotation.x = Math.PI / 2 - 0.5;
    add(this.neck, new THREE.SphereGeometry(0.055, 12, 10), new THREE.MeshStandardMaterial({ color: '#f2c14a', roughness: 0.3, metalness: 0.4 }), 0, -0.33, 0.14);
  }
  recoat(coat) { this.ears = this.eyes = null; this.build(COATS[coat] || COATS.ginger); }
  pet() { this.happy = 2.6; }

  update(dt) {
    this.t += dt;
    this.happy = Math.max(0, this.happy - dt);
    const k = this.k;
    const to = (n, v) => { k[n] = lerp(k[n], v, 1 - Math.exp(-dt * 7)); };
    to('sit', this.pose === 'sit' ? 1 : 0);
    to('lie', this.pose === 'lie' ? 1 : 0);
    to('walk', this.pose === 'walk' ? 1 : 0);
    to('happy', this.happy > 0 ? 1 : 0);
    const { t } = this;
    const breath = Math.sin(t * (this.pose === 'lie' ? 1.5 : 2.2));
    const step = t * 10;
    // sitting tips the trunk up on its haunches, lying sinks it to the floor
    this.body.position.y = 0.62 - k.sit * 0.08 - k.lie * 0.27 + k.walk * Math.abs(Math.sin(step)) * 0.03;
    this.body.position.z = -k.sit * 0.12;
    this.body.rotation.x = -k.sit * 0.66;
    this.body.rotation.z = k.walk * Math.sin(step) * 0.03;
    this.trunk.scale.set(1 + breath * 0.014 + k.lie * 0.07, 1 + breath * 0.018, 1 - k.sit * 0.1);
    this.neck.rotation.x = k.sit * 0.66 + k.lie * 0.26;
    this.neck.position.set(0, 0.24 + k.sit * 0.05 - k.lie * 0.1, 0.6 - k.sit * 0.06);
    const look = Math.sin(t * 0.42) * Math.sin(t * 0.17 + 1);
    this.head.position.y = 0.14 + breath * 0.008;
    this.head.rotation.y = look * 0.55 * (1 - k.lie) * (1 - k.happy);
    this.head.rotation.z = Math.sin(t * 0.31) * 0.09 + k.happy * Math.sin(t * 5) * 0.09;
    this.head.rotation.x = k.lie * 0.12 - k.happy * 0.14;
    this.legs.forEach((l, i) => {
      const front = i < 2;
      const swing = Math.sin(step + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 * k.walk;
      l.rotation.x = swing + (front ? k.sit * 0.62 - k.lie * 1.35 : -k.sit * 0.86 - k.lie * 1.4);
      const s = 1 - (front ? 0 : k.sit * 0.35) - k.lie * 0.2;
      l.scale.set(1, s, 1);
      l.position.y = -0.12 - k.lie * 0.08 + (front ? k.sit * 0.02 : 0);
    });
    this.tail.forEach((b, i) => {
      const f = i / this.tail.length;
      b.rotation.x = i === 0 ? 0.5 * k.walk + k.sit * 0.62 + k.lie * 0.05 : (0.2 * k.walk + 0.02 * k.sit) * (1 - f);
      b.rotation.y = (Math.sin(t * 1.7 - i * 0.55) * 0.1 + (i ? 0.31 : 0.5) * k.sit + (i ? 0.36 : 0.6) * k.lie) * (1 - k.walk * 0.5);
    });
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 2 + Math.random() * 4;
    const shut = this.blink < 0 || k.lie > 0.7 && this.pose === 'lie' || k.happy > 0.5;
    for (const e of this.eyes) { e.eye.children.forEach(m => { m.visible = m === e.shut ? shut : !shut; }); }
    this.ears.forEach((e, i) => { e.rotation.y = Math.max(0, Math.sin(t * 0.9 + i * 2) - 0.93) * 5 * (i ? 1 : -1); });
  }
}

export { V };
