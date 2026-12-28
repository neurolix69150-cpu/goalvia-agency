// Construit le contenu embarqué dans l'application iPhone et Android.
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
execSync('node scripts/charger.mjs', { stdio: 'inherit' });
execSync('npx astro build --outDir dist-app', { stdio: 'inherit', env: { ...process.env, PUBLIC_APP: '1' } });
const parcourir = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? parcourir(join(d, e.name)) : [join(d, e.name)]));
for (const f of parcourir('dist-app').filter((x) => x.endsWith('.html'))) {
  const h = readFileSync(f, 'utf8').replace(/(<a\b[^>]*?\shref=")(\/[^"?#]*)([^"]*)"/g, (_, a, p, q) => `${a}${p === '/' ? '/index' : p}.html${q}"`);
  writeFileSync(f, h);
}
for (const f of ['sw.js', 'site.webmanifest', 'robots.txt', 'sitemap.xml', 'partage.png', 'admin.html', 'contenu.json']) rmSync(join('dist-app', f), { force: true });
