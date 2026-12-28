// Assistant IA de l'admin. Il prépare des propositions ; rien n'est enregistré sans validation, rien n'est en ligne sans « Publier ».
import { base, dansLesTemps } from '../serveur/base.js';
import { memeSite, reponse } from '../serveur/http.js';
import { PREFIXE, enregistrerFiche, modifie, noterAction, qui, resteVisible } from '../serveur/fiches.js';
import { MODELES, PAR_JOUR, appliquer, demander, relire } from '../serveur/ia.js';
import { Refus, typeImage } from '../serveur/regles.js';
const refuser = (m: string): never => { throw new Refus(m); };
const enPanne = (e: Error) => { if (e instanceof Refus) return reponse(400, { erreur: e.message }, null); console.error('Assistant', e.message); return reponse(500, { erreur: 'L\'assistant ne répond pas. Réessaie dans un instant.' }, null); };
export const GET = (req: Request) => dansLesTemps(lire(req), 57_000).catch(enPanne);
export const POST = (req: Request) => dansLesTemps(ecrire(req), 57_000).catch(enPanne);

async function lire(req: Request) {
  const sql = base(), u = new URL(req.url, 'http://x'), a = u.searchParams.get('a');
  if (!sql) return reponse(503, { erreur: 'La base de données n\'est pas encore branchée.' }, null);
  if (!a) {
    // Passage quotidien lancé par Vercel. Une seule fois par tranche de 20 heures, même si l'adresse est appelée par quelqu'un d'autre.
    const s = process.env.CRON_SECRET; if (s && req.headers.get('authorization') !== `Bearer ${s}`) return reponse(401, { erreur: 'Refusé.' }, null);
    const [r] = await sql`insert into goalvia.reglages(cle, valeur) values('ia-passage', 'true'::jsonb) on conflict (cle) do update set maj = now() where goalvia.reglages.maj < now() - interval '20 hours' returning 1`;
    if (!r) return reponse(200, { fait: false }, null);
    await relire(sql, req, Date.now() + 50_000); return reponse(200, { fait: true }, null);
  }
  if (!(await qui(sql, req))) return reponse(401, { erreur: 'Reconnecte-toi.' }, null);
  if (a === 'photo') {
    const [p] = await sql`select photo_type, photo from goalvia.propositions where id = ${Number(u.searchParams.get('id')) || 0} and photo is not null`;
    return p ? new Response(p.photo, { headers: { 'Content-Type': p.photo_type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } }) : reponse(404, { erreur: 'Photo absente.' }, null);
  }
  if (a !== 'etat') return reponse(404, { erreur: 'Inconnu.' }, null);
  const [propositions, [m], [l], [n]] = await Promise.all([
    sql`select p.id, p.quand, p.auto, p.genre, p.slug, p.champs, p.raison, p.avec_photo, p.photo is not null photo_recue, e.donnees avant, e.visible from goalvia.propositions p left join goalvia.elements e on e.genre = p.genre and e.slug = p.slug where p.etat = 'attente' order by p.id desc limit 100`,
    sql`select valeur from goalvia.reglages where cle = 'ia'`, sql`select valeur from goalvia.reglages where cle = 'ia-relecture'`, sql`select count(*)::int n from goalvia.ia_appels where quand > now() - interval '24 hours'`,
  ]);
  return reponse(200, {
    modeles: MODELES, modele: MODELES.some(([x]) => x === m?.valeur?.modele) ? m.valeur.modele : MODELES[0][0], relecture: l?.valeur ?? null, utilisees: n.n, limite: PAR_JOUR,
    propositions: propositions.map((p) => { let apres: any = null, probleme = ''; try { if (p.slug && !p.avant) refuser('Cette fiche n\'existe plus.'); apres = appliquer(p.genre, p.avant, p.champs); } catch (e) { probleme = (e as Error).message; } return { ...p, apres, probleme }; }),
  }, null);
}

async function ecrire(req: Request) {
  if (!memeSite(req)) return reponse(403, { erreur: 'Origine refusée.' }, null);
  const sql = base(), u = new URL(req.url, 'http://x'), a = u.searchParams.get('a') || '', fin = Date.now() + 50_000;
  if (!sql) return reponse(503, { erreur: 'La base de données n\'est pas encore branchée.' }, null);
  const moi = await qui(sql, req); if (!moi) return reponse(401, { erreur: 'Reconnecte-toi.' }, null);
  if (a === 'photo') {
    const b = Buffer.from(await req.arrayBuffer()), t = typeImage(b); if (!t || b.length > 2_000_000) refuser('Photo illisible ou trop lourde.');
    const r = await sql`update goalvia.propositions set photo = ${b}, photo_type = ${t![0]} where id = ${Number(u.searchParams.get('id')) || 0} and etat = 'attente' and avec_photo returning 1`;
    if (!r.length) refuser('Cette proposition n\'existe plus.'); return reponse(200, {}, null);
  }
  const brut = await req.text(); if (brut.length > 4_300_000) refuser('Trop de photos d\'un coup. Envoie-les en deux fois.');
  let d: any; try { d = JSON.parse(brut || '{}'); } catch { refuser('Demande illisible.'); } if (!d || typeof d !== 'object') refuser('Demande illisible.');
  const ids: number[] = (Array.isArray(d.ids) ? d.ids : []).map(Number).filter(Number.isSafeInteger).slice(0, 100);
  switch (a) {
    case 'demander': {
      const images = (Array.isArray(d.images) ? d.images : []).slice(0, 4).map(String), texte = String(d.texte || '').trim().slice(0, 6000);
      if (!texte && !images.length) refuser('Écris ta demande ou ajoute une photo.');
      if (images.some((i: string) => !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(i))) refuser('Une photo est illisible.');
      const historique = (Array.isArray(d.historique) ? d.historique : []).slice(-8).map((h: any) => ({ moi: !!h?.moi, texte: String(h?.texte || '').slice(0, 3000) })).filter((h: any) => h.texte);
      return reponse(200, await demander(sql, req, { texte, images, historique }, fin), null);
    }
    case 'relire': return reponse(200, await relire(sql, req, fin), null);
    case 'modele': {
      if (!MODELES.some(([x]) => x === d.modele)) refuser('IA inconnue.');
      await sql`insert into goalvia.reglages(cle, valeur) values('ia', ${sql.json({ modele: d.modele })}) on conflict (cle) do update set valeur = excluded.valeur, maj = now()`; await noterAction(sql, moi, 'a changé l\'IA de l\'assistant'); return reponse(200, {}, null);
    }
    case 'refuser': await sql`update goalvia.propositions set etat = 'refusee', photo = null where id = any(${ids}) and etat = 'attente'`; return reponse(200, {}, null);
    case 'accepter': {
      const faites: number[] = [], erreurs: string[] = [];
      for (const id of ids.sort((x, y) => x - y)) try {
        await sql.begin(async (tr) => {
          const t = tr as unknown as typeof sql, [p] = await t`select * from goalvia.propositions where id = ${id} and etat = 'attente' for update`; if (!p) return;
          if (p.avec_photo && !p.photo) refuser('La photo n\'est pas arrivée. Refuse cette proposition et renvoie la photo.');
          const [e] = p.slug ? await t`select donnees, visible from goalvia.elements where genre = ${p.genre} and slug = ${p.slug} for update` : []; if (p.slug && !e) refuser('Une fiche a été supprimée entre-temps.');
          const slug = !p.slug || Object.keys(p.champs).some((c) => c !== 'visible') ? await enregistrerFiche(t, moi, p.genre, p.slug, appliquer(p.genre, e?.donnees, p.champs)) : p.slug;
          if (p.champs.visible !== undefined) { const v = /^oui$/i.test(p.champs.visible.trim()); if (!v) await resteVisible(t, p.genre, slug); await t`update goalvia.elements set visible = ${v}, maj = now() where genre = ${p.genre} and slug = ${slug}`; await modifie(t, moi, `a ${v ? 'affiché' : 'masqué'} ${e?.donnees.nom || p.champs.nom}`); }
          if (p.photo) { const nom = `${PREFIXE[p.genre]}-${slug}`; await t`insert into goalvia.photos(nom, type, donnees) values(${nom}, ${p.photo_type}, ${p.photo}) on conflict (nom) do update set type = excluded.type, donnees = excluded.donnees, maj = now()`; await modifie(t, moi, `a changé la photo ${nom}`); }
          await t`update goalvia.propositions set etat = 'acceptee', photo = null where id = ${id}`; faites.push(id);
        });
      } catch (e) { if (!(e instanceof Refus)) throw e; erreurs.push(e.message); }
      return reponse(200, { faites, erreurs }, null);
    }
  }
  return refuser('Action inconnue.');
}
