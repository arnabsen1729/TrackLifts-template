// Gives the service worker a version that changes whenever any file does, so phones pick up updates.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const h = createHash('sha256');
const files = readdirSync('public', { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => `${f.parentPath}/${f.name}`).sort();
const reset = s => s.replace(/const VERSION = '.*?'/, "const VERSION = 'dev'");
for (const f of files) h.update(f).update(f.endsWith('/sw.js') ? reset(readFileSync(f, 'utf8')) : readFileSync(f));
const v = h.digest('hex').slice(0, 12), sw = readFileSync('public/sw.js', 'utf8');
writeFileSync('public/sw.js', reset(sw).replace("'dev'", `'${v}'`));
console.log('version', v);
