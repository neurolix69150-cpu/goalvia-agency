// Espace admin. Toutes les actions passent ici ; seules « etat », « connexion » et « inscription » marchent sans être connecté.
import { base, dansLesTemps } from '../serveur/base.js';
import { adresseIp, chiffrerMotDePasse, empreinte, jeton, memeSite, reponse, verifierMotDePasse } from '../serveur/http.js';
import { ICONES, LEGAL_REQUIS, Refus, joueur, membre, reglages, service, slugifier, texte, typeImage } from '../serveur/regles.js';
import { statistiques } from '../serveur/visites.js';
import lieux from '../serveur/lieux.js';
type Sql = NonNullable<ReturnType<typeof base>>;
/** Lien de publication Vercel : collé dans Réglages, ou variable DEPLOY_HOOK_URL. Jamais renvoyé au navigateur. */
const crochet = async (sql: Sql): Promise<string | null> => (await sql`select valeur from goalvia.reglages where cle = 'crochet'`)[0]?.valeur ?? process.env.DEPLOY_HOOK_URL ?? null;
type Compte = { id: number; email: string; nom: string; protege: boolean };
/** Le superadmin (premier compte créé) gère seul les accès. Personne ne peut l'effacer ni changer son mot de passe. */
const superadmin = (moi: Compte) => { if (!moi.protege) refuser('Seul le superadmin peut gérer les accès.'); };
const COOKIE = '__Host-goalvia', JOURS = 30, GENRES: Record<string, (d: any) => object> = { joueurs: (d) => joueur(d, lieux), equipe: membre, services: service };
const PREFIXE: Record<string, string> = { joueurs: 'joueur', equipe: 'equipe' };
const refuser = (m: string): never => { throw new Refus(m); };
const poser = (v: string, age: number) => ({ 'Set-Cookie': `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });

async function qui(sql: Sql, req: Request): Promise<Compte | null> {
  const j = (req.headers.get('cookie') || '').match(new RegExp(`(?:^|; )${COOKIE}=([\\w-]{43})`))?.[1]; if (!j) return null;
  const [c] = await sql`select c.id, c.email, c.nom, c.protege from goalvia.sessions s join goalvia.comptes c on c.id = s.compte where s.jeton = ${empreinte(j)} and s.expire > now()`;
  return (c as unknown as Compte) ?? null;
}
async function ouvrirSession(sql: Sql, req: Request, compte: number) {
  const j = jeton(); await sql`insert into goalvia.sessions(jeton, compte, expire) values(${empreinte(j)}, ${compte}, now() + ${JOURS} * interval '1 day')`;
  await sql`update goalvia.comptes set vu = now() where id = ${compte}`;
  return reponse(200, { ok: true }, req, poser(j, JOURS * 86400));
}
async function freiner(sql: Sql, cles: [string, number][]) {
  for (const [cle, max] of cles) { const [{ n }] = await sql`select count(*)::int n from goalvia.tentatives where cle = ${cle} and quand > now() - interval '15 minutes'`; if (n >= max) refuser('Trop d\'essais. Réessaie dans 15 minutes.'); }
}
const motDePasse = (m: unknown) => { const s = typeof m === 'string' ? m : ''; if (s.length < 10) refuser('Le mot de passe doit faire au moins 10 caractères.'); if (s.length > 200) refuser('Mot de passe trop long.'); return s; };
const adresse = (v: unknown) => { const s = String(v || '').trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || s.length > 200) refuser('Adresse e-mail non valide.'); return s; };

async function toutLire(sql: Sql, moi: Compte) {
  const [elements, [r], photos, comptes, [m], [d], liens] = await Promise.all([
    sql`select genre, slug, visible, donnees from goalvia.elements order by ordre, slug`, sql`select valeur from goalvia.reglages where cle = 'general'`,
    sql`select nom, extract(epoch from maj)::bigint::text v from goalvia.photos`, sql`select id, nom, email, vu, protege from goalvia.comptes order by id`,
    sql`select count(*)::int n from goalvia.messages where etat = 'nouveau'`, sql`select valeur from goalvia.reglages where cle = 'modifie'`,
    sql`select l.code, l.nom, l.cible, count(distinct v.visiteur)::int visiteurs, count(v.id) filter (where v.type in ('page', 'fiche'))::int pages, max(v.quand) dernier from goalvia.liens l left join goalvia.visites v on v.source = 'lien:' || l.code group by l.code order by l.cree desc`,
  ]);
  const de = (g: string) => elements.filter((e) => e.genre === g).map((e) => ({ slug: e.slug, visible: e.visible, ...e.donnees }));
  return { moi, joueurs: de('joueurs'), equipe: de('equipe'), services: de('services'), reglages: r.valeur, photos: Object.fromEntries(photos.map((p) => [p.nom, p.v])), comptes, nouveaux: m.n, modifie: d?.valeur ?? null, publication: !!(await crochet(sql)), email: !!process.env.RESEND_API_KEY, liens, icones: ICONES, lieux: Object.keys(lieux), requis: LEGAL_REQUIS };
}
const noterAction = (sql: Sql, moi: Compte, quoi: string) => sql`insert into goalvia.journal(qui, quoi) values(${moi.nom}, ${quoi.slice(0, 200)})`;
async function modifie(sql: Sql, moi: Compte, quoi: string) {
  await sql`insert into goalvia.reglages(cle, valeur) values('modifie', to_jsonb(now())) on conflict (cle) do update set valeur = excluded.valeur, maj = now()`;
  await noterAction(sql, moi, quoi);
}
async function resteVisible(sql: Sql, genre: string, sauf: string) {
  if (genre === 'joueurs' && !(await sql`select 1 from goalvia.elements where genre = 'joueurs' and visible and slug <> ${sauf} limit 1`).length) refuser('Le site doit garder au moins un joueur visible.');
}

async function agir(sql: Sql, req: Request, moi: Compte, a: string, d: any): Promise<object | Response> {
  const genre = String(d.genre || ''), slug = String(d.slug || '');
  if (['enregistrer', 'supprimer', 'visible', 'ordre'].includes(a) && !Object.hasOwn(GENRES, genre)) refuser('Élément inconnu.');
  switch (a) {
    case 'enregistrer': {
      const propre = GENRES[genre](d.donnees || {}) as { nom: string };
      if (slug) {
        if (!(await sql`update goalvia.elements set donnees = ${sql.json(propre as any)}, maj = now() where genre = ${genre} and slug = ${slug} returning 1`).length) refuser('Cet élément n\'existe plus. Recharge la page.');
        await modifie(sql, moi, `a modifié ${propre.nom}`); return { slug };
      }
      const racine = slugifier(propre.nom) || 'fiche'; let s = racine;
      for (let i = 2; (await sql`select 1 from goalvia.elements where genre = ${genre} and slug = ${s}`).length; i++) s = `${racine}-${i}`;
      await sql`insert into goalvia.elements(genre, slug, ordre, donnees) values(${genre}, ${s}, (select coalesce(max(ordre), 0) + 1 from goalvia.elements where genre = ${genre}), ${sql.json(propre as any)})`;
      await modifie(sql, moi, `a ajouté ${propre.nom}`); return { slug: s };
    }
    case 'supprimer': {
      await resteVisible(sql, genre, slug);
      const [x] = await sql`delete from goalvia.elements where genre = ${genre} and slug = ${slug} returning donnees->>'nom' nom`;
      if (PREFIXE[genre]) await sql`delete from goalvia.photos where nom = ${`${PREFIXE[genre]}-${slug}`}`;
      if (x) await modifie(sql, moi, `a supprimé ${x.nom}`); return {};
    }
    case 'visible': {
      if (!d.visible) await resteVisible(sql, genre, slug);
      const [x] = await sql`update goalvia.elements set visible = ${!!d.visible}, maj = now() where genre = ${genre} and slug = ${slug} returning donnees->>'nom' nom`;
      if (x) await modifie(sql, moi, `a ${d.visible ? 'affiché' : 'masqué'} ${x.nom}`); return {};
    }
    case 'ordre': {
      const l = (Array.isArray(d.slugs) ? d.slugs : []).map(String).slice(0, 500);
      await sql.begin(async (t) => { for (const [i, s] of l.entries()) await t`update goalvia.elements set ordre = ${i} where genre = ${genre} and slug = ${s}`; });
      await modifie(sql, moi, 'a changé l\'ordre d\'affichage'); return {};
    }
    case 'reglages': {
      const [r] = await sql`select valeur from goalvia.reglages where cle = 'general'`;
      await sql`update goalvia.reglages set valeur = ${sql.json(reglages(d, r.valeur) as any)}, maj = now() where cle = 'general'`;
      await modifie(sql, moi, 'a modifié les réglages'); return {};
    }
    case 'supprimer-photo': await sql`delete from goalvia.photos where nom = ${String(d.nom || '')}`; await modifie(sql, moi, 'a retiré une photo'); return {};
    case 'crochet': {
      const l = String(d.lien || '').trim(); if (!/^https:\/\/api\.vercel\.com\/v1\/integrations\/deploy\/[\w/-]{10,200}$/.test(l)) refuser('Ce n\'est pas un lien de publication Vercel. Il commence par https://api.vercel.com/v1/integrations/deploy/');
      await sql`insert into goalvia.reglages(cle, valeur) values('crochet', to_jsonb(${l}::text)) on conflict (cle) do update set valeur = excluded.valeur, maj = now()`; await noterAction(sql, moi, 'a branché le bouton Publier'); return {};
    }
    case 'publier': {
      const h = await crochet(sql); if (!h) refuser('Le bouton Publier n\'est pas encore branché à Vercel.');
      const [r] = await sql`select 1 from goalvia.reglages where cle = 'publie' and maj > now() - interval '20 seconds'`; if (r) refuser('Une mise en ligne vient de partir. Attends quelques secondes.');
      const x = await fetch(h!, { method: 'POST' }).catch(() => null); if (!x?.ok) { console.error('Publication refusée', x?.status); refuser('Vercel n\'a pas accepté la mise en ligne. Réessaie dans une minute.'); }
      const [{ t }] = await sql`insert into goalvia.reglages(cle, valeur) values('publie', to_jsonb(now())) on conflict (cle) do update set valeur = excluded.valeur, maj = now() returning maj t`;
      await noterAction(sql, moi, 'a publié le site'); return { demande: t };
    }
    case 'stats': return statistiques(sql, Number(d.jours), /^[a-z0-9-]{1,80}$/.test(d.joueur || '') ? d.joueur : null);
    case 'messages': return { messages: await sql`select id::int, quand, etat, donnees from goalvia.messages order by id desc limit 300` };
    case 'message': if (!['nouveau', 'traite'].includes(d.etat)) refuser('État inconnu.'); await sql`update goalvia.messages set etat = ${d.etat}, maj = now() where id = ${Number(d.id) || 0}`; return {};
    case 'supprimer-message': await sql`delete from goalvia.messages where id = ${Number(d.id) || 0}`; await noterAction(sql, moi, 'a supprimé un message'); return {};
    case 'lien': {
      const nom = texte(d.nom, 'Nom du lien', 60, true), cible = String(d.cible || '/');
      if (!/^\/[a-z0-9/-]*$/.test(cible)) refuser('Page inconnue.');
      const code = `${slugifier(nom).slice(0, 28) || 'lien'}-${jeton().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 4)}`;
      await sql`insert into goalvia.liens(code, nom, cible) values(${code}, ${nom}, ${cible})`; await noterAction(sql, moi, `a créé le lien ${nom}`); return { code };
    }
    case 'supprimer-lien': await sql`delete from goalvia.liens where code = ${String(d.code || '')}`; return {};
    case 'journal': return { journal: await sql`select quand, qui, quoi from goalvia.journal order by id desc limit 60` };
    case 'inviter': {
      superadmin(moi);
      const cible = Number(d.compte) || null, nom = cible ? '' : texte(d.nom, 'Nom', 80, true), j = jeton();
      if (cible && !(await sql`select 1 from goalvia.comptes where id = ${cible}`).length) refuser('Ce compte n\'existe plus.');
      await sql`insert into goalvia.invitations(jeton, compte, nom, expire) values(${empreinte(j)}, ${cible}, ${nom}, now() + interval '7 days')`;
      await noterAction(sql, moi, cible ? 'a créé un lien de nouveau mot de passe' : `a invité ${nom}`); return { jeton: j };
    }
    case 'supprimer-compte': {
      superadmin(moi);
      const id = Number(d.id) || 0; if (id === moi.id) refuser('Tu ne peux pas supprimer ton propre compte.');
      const [x] = await sql`delete from goalvia.comptes where id = ${id} and not protege returning nom`; if (x) await noterAction(sql, moi, `a retiré l'accès de ${x.nom}`); return {};
    }
    case 'mot-de-passe': {
      await freiner(sql, [[`mdp:${moi.id}`, 8]]);
      const [c] = await sql`select mdp from goalvia.comptes where id = ${moi.id}`;
      if (!(await verifierMotDePasse(String(d.actuel || '').slice(0, 200), c.mdp))) { await sql`insert into goalvia.tentatives(cle) values(${`mdp:${moi.id}`})`; refuser('Le mot de passe actuel n\'est pas le bon.'); }
      const h = await chiffrerMotDePasse(motDePasse(d.nouveau));
      await sql`update goalvia.comptes set mdp = ${h} where id = ${moi.id}`; await sql`delete from goalvia.sessions where compte = ${moi.id}`; return ouvrirSession(sql, req, moi.id);
    }
  }
  return refuser('Action inconnue.');
}

export const GET = (req: Request) => dansLesTemps(lire(req)).catch(enPanne);
export const POST = (req: Request) => dansLesTemps(ecrire(req)).catch(enPanne);
const enPanne = (e: Error) => { console.error('Admin', e.message); return reponse(500, { erreur: 'La base ne répond pas. Réessaie dans un instant.' }, null); };
async function lire(req: Request) {
  const sql = base(), u = new URL(req.url, 'http://x'), a = u.searchParams.get('a');
  if (!sql) return reponse(503, { erreur: 'La base de données n\'est pas encore branchée.' }, null);
  try {
    const moi = await qui(sql, req);
    if (a === 'etat') return reponse(200, moi ? await toutLire(sql, moi) : { moi: null }, null);
    if (!moi) return reponse(401, { erreur: 'Reconnecte-toi.' }, null);
    if (a === 'photo') {
      const [p] = await sql`select type, donnees from goalvia.photos where nom = ${u.searchParams.get('nom') || ''}`;
      return p ? new Response(p.donnees, { headers: { 'Content-Type': p.type, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' } }) : reponse(404, { erreur: 'Photo absente.' }, null);
    }
    return reponse(404, { erreur: 'Inconnu.' }, null);
  } catch (e) { console.error('Admin', (e as Error).message); return reponse(500, { erreur: 'Le serveur ne répond pas. Réessaie dans un instant.' }, null); }
}
async function ecrire(req: Request) {
  if (!memeSite(req)) return reponse(403, { erreur: 'Origine refusée.' }, null);
  const sql = base(), u = new URL(req.url, 'http://x'), a = u.searchParams.get('a') || '';
  if (!sql) return reponse(503, { erreur: 'La base de données n\'est pas encore branchée.' }, null);
  try {
    if (a === 'envoyer-photo') {
      const moi = await qui(sql, req); if (!moi) return reponse(401, { erreur: 'Reconnecte-toi.' }, null);
      const nom = u.searchParams.get('nom') || '', [, g, s] = nom.match(/^(joueur|equipe)-([a-z0-9-]{1,80})$/) || [];
      if (nom !== 'hero' && !(g && (await sql`select 1 from goalvia.elements where genre = ${g === 'joueur' ? 'joueurs' : 'equipe'} and slug = ${s}`).length)) refuser('Enregistre d\'abord la fiche.');
      const b = Buffer.from(await req.arrayBuffer()); if (b.length > 2_000_000) refuser('Photo trop lourde.');
      const t = typeImage(b); if (!t) refuser('Ce fichier n\'est pas une photo JPG, PNG ou WebP.');
      await sql`insert into goalvia.photos(nom, type, donnees) values(${nom}, ${t![0]}, ${b}) on conflict (nom) do update set type = excluded.type, donnees = excluded.donnees, maj = now()`;
      await modifie(sql, moi, `a changé la photo ${nom}`); return reponse(200, {}, null);
    }
    const brut = await req.text(); if (brut.length > 100_000) refuser('Trop de texte.');
    let d: any; try { d = JSON.parse(brut || '{}'); } catch { refuser('Demande illisible.'); } if (!d || typeof d !== 'object') refuser('Demande illisible.');
    if (a === 'connexion') {
      const email = String(d.email || '').trim().toLowerCase().slice(0, 200), ce = `email:${empreinte(email)}`, ci = `ip:${empreinte(adresseIp(req))}`;
      await freiner(sql, [[ce, 8], [ci, 25]]);
      const [c] = await sql`select id, mdp from goalvia.comptes where email = ${email}`;
      // Même durée de réponse que le compte existe ou non.
      const ok = await verifierMotDePasse(String(d.mdp || '').slice(0, 200), c?.mdp ?? `${'A'.repeat(24)}.${'A'.repeat(43)}=`);
      if (!c || !ok) { await sql`insert into goalvia.tentatives(cle) values(${ce}), (${ci})`; return reponse(401, { erreur: 'E-mail ou mot de passe incorrect.' }, null); }
      await sql`delete from goalvia.tentatives where cle = ${ce}`; return ouvrirSession(sql, req, c.id);
    }
    if (a === 'invitation' || a === 'inscription') {
      const ci = `inv:${empreinte(adresseIp(req))}`; await freiner(sql, [[ci, 20]]);
      const e = empreinte(String(d.jeton || '')), [i] = await sql`select i.compte, i.nom, c.email, c.nom compte_nom from goalvia.invitations i left join goalvia.comptes c on c.id = i.compte where i.jeton = ${e} and i.expire > now()`;
      if (!i) { await sql`insert into goalvia.tentatives(cle) values(${ci})`; refuser('Ce lien n\'est plus valable. Demande un nouveau lien.'); }
      if (a === 'invitation') return reponse(200, { nom: i.nom, email: i.email ?? '', nouveau: !i.compte }, null);
      const mdp = await chiffrerMotDePasse(motDePasse(d.mdp)), nom = i.compte ? '' : texte(d.nom, 'Nom', 80, true), email = i.compte ? '' : adresse(d.email);
      const id = await sql.begin(async (t) => {
        if (!(await t`delete from goalvia.invitations where jeton = ${e} returning 1`).length) refuser('Ce lien a déjà servi.');
        if (i.compte) { await t`update goalvia.comptes set mdp = ${mdp} where id = ${i.compte}`; await t`delete from goalvia.sessions where compte = ${i.compte}`; return i.compte as number; }
        if ((await t`select 1 from goalvia.comptes where email = ${email}`).length) refuser('Un compte existe déjà avec cet e-mail. Connecte-toi.');
        return (await t`insert into goalvia.comptes(email, nom, mdp, protege) values(${email}, ${nom}, ${mdp}, not exists (select 1 from goalvia.comptes where protege)) returning id`)[0].id as number;
      });
      return ouvrirSession(sql, req, id);
    }
    if (a === 'deconnexion') { const j = (req.headers.get('cookie') || '').match(new RegExp(`${COOKIE}=([\\w-]{43})`))?.[1]; if (j) await sql`delete from goalvia.sessions where jeton = ${empreinte(j)}`; return reponse(200, {}, null, poser('', 0)); }
    const moi = await qui(sql, req); if (!moi) return reponse(401, { erreur: 'Reconnecte-toi.' }, null);
    const r = await agir(sql, req, moi, a, d); return r instanceof Response ? r : reponse(200, r, null);
  } catch (e) {
    if (e instanceof Refus) return reponse(400, { erreur: e.message }, null);
    console.error('Admin', a, (e as Error).message); return reponse(500, { erreur: 'Le serveur ne répond pas. Réessaie dans un instant.' }, null);
  }
}
