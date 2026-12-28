// Avant chaque construction : récupère le contenu publié et l'écrit dans src/data/contenu.json.
// 1. la base de l'admin si elle est branchée ; 2. le site en ligne (application, via CONTENU_URL) ; 3. src/data/base.json.
import { existsSync, readFileSync, writeFileSync, readdirSync, rmSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { adresseBase, connecter, preparer } from '../serveur/base.js';
import { typeImage } from '../serveur/regles.js';
import { PREMIERE_INVITATION } from '../serveur/premiere-invitation.js';
const DOSSIER = 'public/photos', IMPORT = 'photos-a-importer', depart = JSON.parse(readFileSync('src/data/base.json', 'utf8'));
const traductions = JSON.parse(readFileSync('src/data/traductions.json', 'utf8'));
/** Champs anglais vides dont le texte français est connu : on les remplit. Renvoie null s'il n'y a rien à faire. */
function completer(genre, d) {
  const cles = { joueurs: ['texte'], equipe: ['role', 'texte'], services: ['nom', 'texte'] }[genre], en = { ...d.en }; let change = false;
  for (const k of cles) if (!en[k] && traductions[d[k]]) { en[k] = traductions[d[k]]; change = true; }
  return change ? { ...d, en } : null;
}
const estPhoto = (f) => /^(joueur-.+|equipe-.+|hero)\.(webp|png|jpg)$/.test(f);
const viderPhotos = () => { mkdirSync(DOSSIER, { recursive: true }); for (const f of readdirSync(DOSSIER)) if (estPhoto(f)) rmSync(`${DOSSIER}/${f}`); };
const ecrire = (c, d) => { for (const g of ['joueurs', 'equipe', 'services']) c[g] = c[g].map((x) => completer(g, x) ?? x); writeFileSync('src/data/contenu.json', JSON.stringify(c)); console.log(`Contenu : ${d}. ${c.joueurs.length} joueurs, ${c.equipe.length} membres, ${c.services.length} services.`); };

async function depuisLaBase(adresse) {
  const sql = connecter(adresse);
  try {
    await sql.begin(async (t) => {
      await t`select pg_advisory_xact_lock(712024)`; // deux constructions en même temps ne se gênent pas
      await preparer(t);
      const [{ n }] = await t`select count(*)::int n from goalvia.elements`;
      if (!n) {
        for (const genre of ['joueurs', 'equipe', 'services']) for (const [i, { slug, ...d }] of depart[genre].entries()) await t`insert into goalvia.elements(genre, slug, ordre, donnees) values(${genre}, ${slug}, ${i}, ${t.json(d)})`;
        await t`insert into goalvia.reglages(cle, valeur) values('general', ${t.json(depart.reglages)}) on conflict do nothing`;
        for (const f of readdirSync(DOSSIER).filter(estPhoto)) { const b = readFileSync(`${DOSSIER}/${f}`), ty = typeImage(b); if (ty) await t`insert into goalvia.photos(nom, type, donnees) values(${f.replace(/\.\w+$/, '')}, ${ty[0]}, ${b}) on conflict do nothing`; }
        console.log('Base vide : contenu de départ enregistré.');
      }
      // Photos déposées dans photos-a-importer/ : chacune entre une seule fois dans la base. Une photo changée ensuite dans l'admin n'est jamais écrasée.
      for (const f of existsSync(IMPORT) ? readdirSync(IMPORT).filter(estPhoto) : []) {
        const b = readFileSync(`${IMPORT}/${f}`), ty = typeImage(b), nom = f.replace(/\.\w+$/, ''); if (!ty) continue;
        const cle = `photo-importee:${nom}:${createHash('sha256').update(b).digest('hex').slice(0, 16)}`;
        if (!(await t`insert into goalvia.reglages(cle, valeur) values(${cle}, 'true'::jsonb) on conflict do nothing returning cle`).length) continue;
        await t`insert into goalvia.photos(nom, type, donnees) values(${nom}, ${ty[0]}, ${b}) on conflict (nom) do update set type = excluded.type, donnees = excluded.donnees, maj = now()`;
        console.log(`Photo importée : ${nom}.`);
      }
      for (const x of await t`select genre, slug, donnees from goalvia.elements`) { const d = completer(x.genre, x.donnees); if (d) await t`update goalvia.elements set donnees = ${t.json(d)} where genre = ${x.genre} and slug = ${x.slug}`; }
      const [{ c }] = await t`select count(*)::int c from goalvia.comptes`;
      if (!c) await t`insert into goalvia.invitations(jeton, nom, expire) values(${PREMIERE_INVITATION}, '', now() + interval '30 days') on conflict do nothing`;
    });
    const [{ genere }] = await sql`select now() genere`;
    const lire = (g) => sql`select slug, donnees from goalvia.elements where genre = ${g} and visible order by ordre, slug`.then((r) => r.map((x) => ({ slug: x.slug, ...x.donnees })));
    const [joueurs, equipe, services, [r], photos] = await Promise.all([lire('joueurs'), lire('equipe'), lire('services'), sql`select valeur from goalvia.reglages where cle = 'general'`, sql`select nom, type, donnees from goalvia.photos`]);
    viderPhotos();
    const noms = {}, visibles = new Set(['hero', ...joueurs.map((j) => `joueur-${j.slug}`), ...equipe.map((m) => `equipe-${m.slug}`)]);
    for (const p of photos) if (visibles.has(p.nom)) { const f = `${p.nom}.${typeImage(p.donnees)[1]}`; writeFileSync(`${DOSSIER}/${f}`, p.donnees); noms[p.nom] = f; }
    ecrire({ genere: genere.toISOString(), joueurs, equipe, services, reglages: r.valeur, photos: noms }, 'base de l\'admin');
  } finally { await sql.end({ timeout: 5 }); }
}
async function depuisLeSite(adresse) {
  const lire = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(20_000) }); if (!r.ok) throw new Error(`${u} : ${r.status}`); return r; };
  const c = await (await lire(`${adresse}/contenu.json`)).json(); if (!c.joueurs?.length || !c.reglages) throw new Error('contenu incomplet');
  const recues = await Promise.all(Object.values(c.photos).filter(estPhoto).map(async (f) => [f, Buffer.from(await (await lire(`${adresse}/photos/${f}`)).arrayBuffer())]));
  viderPhotos(); for (const [f, b] of recues) writeFileSync(`${DOSSIER}/${f}`, b);
  ecrire(c, `site en ligne (${adresse})`);
}
const base = adresseBase(true), site = process.env.CONTENU_URL;
// Base branchée mais illisible : on arrête tout, l'ancienne version du site reste en ligne.
if (base) await depuisLaBase(base);
else {
  let fait = false;
  if (site) try { await depuisLeSite(site); fait = true; } catch (e) { console.warn(`Site en ligne illisible (${e.message}), contenu de départ utilisé.`); }
  if (!fait) ecrire({ genere: null, ...depart, photos: Object.fromEntries(readdirSync(DOSSIER).filter(estPhoto).map((f) => [f.replace(/\.\w+$/, ''), f])) }, 'fichiers du projet');
}
