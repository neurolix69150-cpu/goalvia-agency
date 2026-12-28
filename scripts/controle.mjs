// Contrôles de la partie 13 du brief. Lancé à chaque construction : une erreur bloque la mise en ligne.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const d = process.argv[2] || 'dist', erreurs = [], avis = [];
const parcourir = (x) => readdirSync(x, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? parcourir(join(x, e.name)) : [join(x, e.name)]));
const pages = parcourir(d).filter((f) => f.endsWith('.html'));
const existe = (p) => p === '/' || existsSync(join(d, p)) || existsSync(join(d, `${p}.html`));
// L'e-mail choisi dans Réglages est admis, même en Gmail. Toute autre adresse Gmail bloque la mise en ligne.
const emailAdmis = JSON.parse(readFileSync('src/data/contenu.json', 'utf8')).reglages.site.email;
for (const f of pages) {
  const h = readFileSync(f, 'utf8'), visible = h.replace(/<(script|style|template)[\s\S]*?<\/\1>/g, ''), txt = visible.replace(/<[^>]+>/g, ' ');
  const e = (m) => erreurs.push(`${f} : ${m}`);
  if (/gmail/i.test(h.replaceAll(emailAdmis, ''))) e('adresse Gmail');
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
const { joueurs, equipe, photos: recues, reglages: { site, legal } } = JSON.parse(readFileSync('src/data/contenu.json', 'utf8'));
if (!joueurs.length) erreurs.push('aucun joueur');
const tm = joueurs.map((j) => j.transfermarkt).filter(Boolean); if (new Set(tm).size !== tm.length) avis.push('le même lien Transfermarkt sert à deux joueurs');
const sansTm = joueurs.filter((j) => !j.transfermarkt).map((j) => j.nom); if (sansTm.length) avis.push(`sans lien Transfermarkt : ${sansTm.join(', ')}`);
const vides = ['editeur', 'statut', 'immatriculation', 'adresse', 'hebergeurTelephone'].filter((k) => !legal[k]);
if (vides.length) (site.ouvert ? erreurs : avis).push(`mentions légales à compléter : ${vides.join(', ')}`);
const total = joueurs.length + equipe.length, photos = Object.keys(recues).filter((f) => f !== 'hero').length; if (photos < total) avis.push(`${photos} photos reçues sur ${total}`);
const attente = joueurs.filter((j) => !j.club).map((j) => j.nom); if (attente.length) avis.push(`clubs à confirmer, masqués : ${attente.join(', ')}`);
if (!site.ouvert) avis.push('site fermé à Google');
console.log(`\nContrôle GoalVia Agency : ${pages.length} pages`); avis.forEach((x) => console.log('  à faire  ', x)); erreurs.forEach((x) => console.log('  ERREUR   ', x));
if (erreurs.length) process.exit(1); console.log('  Aucune erreur.\n');
