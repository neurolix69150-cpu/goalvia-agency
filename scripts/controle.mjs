// Contrôles de la partie 13 du brief. Lancé à chaque construction : une erreur bloque la mise en ligne.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const d = process.argv[2] || 'dist', erreurs = [], avis = [];
const parcourir = (x) => readdirSync(x, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? parcourir(join(x, e.name)) : [join(x, e.name)]));
const pages = parcourir(d).filter((f) => f.endsWith('.html'));
const existe = (p) => p === '/' || existsSync(join(d, p)) || existsSync(join(d, `${p}.html`));
for (const f of pages) {
  const h = readFileSync(f, 'utf8'), visible = h.replace(/<(script|style|template)[\s\S]*?<\/\1>/g, ''), txt = visible.replace(/<[^>]+>/g, ' ');
  const e = (m) => erreurs.push(`${f} : ${m}`);
  if (/gmail/i.test(h)) e('adresse Gmail');
  if (/lorem ipsum|\[[A-Za-zÀ-ÿ][^\]]*\]/i.test(txt)) e('texte de remplissage ou entre crochets');
  if (/Goalvia|GOALVIA|Goal Via/.test(txt)) e('nom de l\'agence mal écrit');
  if ((visible.match(/<h1[\s>]/g) || []).length !== 1) e('il faut un seul grand titre');
  if (!/<title>.+<\/title>/.test(h) || !/name="description" content=".+"/.test(h)) e('titre ou description Google absents');
  for (const [, t] of h.matchAll(/<img\b([^>]*)>/g)) if (!/\balt=/.test(t) && !/\salt(\s|$)/.test(t)) e('photo sans texte alternatif');
  for (const [b, u] of h.matchAll(/<a\b[^>]*?\shref="([^"]*)"[^>]*>/g)) {
    if (!u || u === '#') e('lien vide');
    else if (/transfermarkt|youtube/.test(u) && !b.includes('target="_blank"')) e(`${u} ne s'ouvre pas dans un nouvel onglet`);
    else if (u.startsWith('/') && !existe(u.replace(/[?#].*/, ''))) e(`lien cassé ${u}`);
  }
}
const src = readFileSync('src/data/joueurs.ts', 'utf8'), equipe = readFileSync('src/data/equipe.ts', 'utf8'), site = readFileSync('src/data/site.ts', 'utf8');
const nj = (src.match(/slug: '/g) || []).length, nm = (equipe.match(/groupe:/g) || []).length;
if (nj !== 12) avis.push(`${nj} joueurs (le brief en prévoit 12)`); if (nm !== 8) avis.push(`${nm} membres (8 attendus)`);
const tm = [...src.matchAll(/tm\('([^']+)'/g)].map((m) => m[1]); if (new Set(tm).size !== nj) erreurs.push('liens Transfermarkt manquants ou en double');
const vides = ['editeur', 'statut', 'immatriculation', 'adresse', 'hebergeurTelephone'].filter((k) => new RegExp(`\\b${k}: ''`).test(site));
if (vides.length) (/ouvert: true/.test(site) ? erreurs : avis).push(`mentions légales à compléter : ${vides.join(', ')}`);
const photos = (existsSync('public/photos') ? readdirSync('public/photos') : []).filter((f) => /^(joueur|equipe)-/.test(f)).length; if (photos < 20) avis.push(`${photos} photos reçues sur 20`);
const attente = [...src.matchAll(/nom: ["']([^\n]*?)["'], initiales[\s\S]*?club: (null|["'])/g)].filter((m) => m[2] === 'null').map((m) => m[1]); if (attente.length) avis.push(`clubs à confirmer, masqués : ${attente.join(', ')}`);
if (!/ouvert: true/.test(site)) avis.push('site fermé à Google (ouvert: false)');
console.log(`\nContrôle GoalVia Agency : ${pages.length} pages`); avis.forEach((x) => console.log('  à faire  ', x)); erreurs.forEach((x) => console.log('  ERREUR   ', x));
if (erreurs.length) process.exit(1); console.log('  Aucune erreur.\n');
