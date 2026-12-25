// Packs furniture (.obj) into one small file, assets/models/home.bin.
//   node tools/models.mjs "<folder of .obj files>"
// The models are from Quaternius' Ultimate House Interior Pack (CC0).
// Layout: u32 length of the JSON, the JSON, then for each group: positions
// (i16 x3, times the model's scale), normals (i8 x3), indices (u16).
import fs from 'node:fs';
import path from 'node:path';

const from = process.argv[2];
const WANT = `Couch_Medium1 Couch_Medium2 Couch_Large2 Couch_Small1 Couch_Small2 Fireplace Bookshelf Shelf_Small1
Light_Stand1 Light_Stand2 Light_Floor1 Light_Floor3 Light_Floor4 Table_RoundSmall Table_RoundSmall2 Table_RoundLarge
Houseplant_1 Houseplant_2 Houseplant_3 Houseplant_4 Houseplant_5 Houseplant_6 Houseplant_7 Curtains_Double Window_Large1
Bed_King Bed_Single NightStand_1 NightStand_2 NightStand_3 Drawer_1 Drawer_3 Drawer_4 Chair_1 Chair_2 Chair_3 Stool
Kitchen_2Drawers Kitchen_3Drawers Kitchen_Cabinet1 Kitchen_Sink Kitchen_Oven Kitchen_Fridge
Light_Ceiling1 Light_Ceiling2 Light_Cube2 Door_1`.split(/\s+/);

const head = {};
const chunks = [];
let at = 0;
let tris = 0;
const push = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const o = at; chunks.push(b); at += b.length; if (at % 2) { chunks.push(Buffer.alloc(1)); at++; } return o; };

for (const name of WANT) {
  const V = [];
  const N = [];
  const groups = new Map();
  let mat = 'White';
  for (const line of fs.readFileSync(path.join(from, name + '.obj'), 'utf8').split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') V.push(p.slice(1, 4).map(Number));
    else if (p[0] === 'vn') N.push(p.slice(1, 4).map(Number));
    else if (p[0] === 'usemtl') mat = p[1];
    else if (p[0] === 'f') {
      if (!groups.has(mat)) groups.set(mat, { seen: new Map(), pos: [], nor: [], idx: [] });
      const g = groups.get(mat);
      const ids = p.slice(1).map(t => {
        const [v, , n] = t.split('/').map(Number);
        const q = N[n - 1].map(k => Math.round(k * 127));
        const key = v + '|' + q.join(',');
        if (!g.seen.has(key)) { g.seen.set(key, g.pos.length / 3); g.pos.push(...V[v - 1]); g.nor.push(...q); }
        return g.seen.get(key);
      });
      for (let i = 1; i + 1 < ids.length; i++) { g.idx.push(ids[0], ids[i], ids[i + 1]); tris++; }
    }
  }
  const big = Math.max(...V.flat().map(Math.abs));
  head[name] = { s: big / 32767, g: [...groups].map(([m, g]) => ({ m, n: g.pos.length / 3, k: g.idx.length, p: push(Int16Array.from(g.pos, v => Math.round(v / big * 32767))), q: push(Int8Array.from(g.nor)), i: push(Uint16Array.from(g.idx)) })) };
}
const json = Buffer.from(JSON.stringify(head));
const pad = Buffer.alloc((4 - (json.length % 4)) % 4, 32);
const len = Buffer.alloc(4);
len.writeUInt32LE(json.length + pad.length);
const out = path.resolve(import.meta.dirname, '../assets/models/home.bin');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([len, json, pad, ...chunks]));
fs.writeFileSync(path.join(path.dirname(out), 'LICENSE.txt'), 'home.bin holds furniture from the Ultimate House Interior Pack by Quaternius\n(https://quaternius.com), released under CC0 1.0, repacked and recolored here.\nhttps://creativecommons.org/publicdomain/zero/1.0/\n');
console.log(WANT.length + ' models, ' + tris + ' triangles, ' + Math.round(fs.statSync(out).size / 1024) + ' KB');
