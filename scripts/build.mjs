import { cp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
await mkdir(dist, { recursive: true });
for (const file of ['index.html', 'styles.css', 'app.js', 'assets', 'lib', 'data', 'docs', 'skills']) {
  await cp(resolve(root, file), resolve(dist, file), { recursive: true });
}
await writeFile(resolve(dist, '.nojekyll'), '');
const html = await readFile(resolve(dist, 'index.html'), 'utf8');
if (!html.includes('择校有据')) throw new Error('站点标题缺失');
console.log('Static build ready: dist/');
