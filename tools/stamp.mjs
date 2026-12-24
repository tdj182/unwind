// node tools/stamp.mjs : lists every file the site needs in sw.js so it can be
// played offline, with a version made from their contents. Run before pushing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '..');
const wanted = ['index.html', 'manifest.webmanifest', 'css', 'js', 'assets', 'icons', 'vendor'];
const walk = p => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).sort().flatMap(f => walk(path.join(p, f))) : [p]);
const files = wanted.flatMap(w => walk(path.join(root, w)))
  .map(p => path.relative(root, p).replaceAll('\\', '/'))
  .filter(f => !/(LICENSE|OFL|share\.png)/.test(f));

const sum = crypto.createHash('sha256');
for (const f of files) sum.update(f).update(fs.readFileSync(path.join(root, f), /\.(js|css|html|webmanifest)$/.test(f) ? 'utf8' : undefined).toString().replaceAll('\r\n', '\n'));
const version = sum.digest('hex').slice(0, 10);

const sw = path.join(root, 'sw.js');
const text = fs.readFileSync(sw, 'utf8')
  .replace(/const VERSION = '.*';/, `const VERSION = '${version}';`)
  .replace(/const FILES = \[[\s\S]*?\];/, `const FILES = [\n  './',\n${files.map(f => `  '${f}',`).join('\n')}\n];`);
fs.writeFileSync(sw, text);
console.log(files.length + ' files, version ' + version);
