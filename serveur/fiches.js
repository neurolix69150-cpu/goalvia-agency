// Lecture du compte connecté et écriture des fiches : commun à l'admin et à l'assistant.
import { empreinte } from './http.js';
import { Refus, joueur, membre, service, slugifier } from './regles.js';
import lieux from './lieux.js';
/** @typedef {{ id: number, email: string, nom: string, protege: boolean }} Compte */
/** @typedef {import('postgres').Sql} Sql */
export const COOKIE = '__Host-goalvia';
/** @type {Record<string, (d: any) => any>} */
export const GENRES = { joueurs: (d) => joueur(d, lieux), equipe: membre, services: service };
/** @type {Record<string, string>} */
export const PREFIXE = { joueurs: 'joueur', equipe: 'equipe' };

/** @param {Sql} sql @param {Request} req @returns {Promise<Compte | null>} */
export async function qui(sql, req) {
  const j = (req.headers.get('cookie') || '').match(new RegExp(`(?:^|; )${COOKIE}=([\\w-]{43})`))?.[1]; if (!j) return null;
  const [c] = await sql`select c.id, c.email, c.nom, c.protege from goalvia.sessions s join goalvia.comptes c on c.id = s.compte where s.jeton = ${empreinte(j)} and s.expire > now()`;
  return /** @type {any} */ (c) ?? null;
}
/** @param {Sql} sql @param {{ nom: string }} moi @param {string} quoi */
export const noterAction = (sql, moi, quoi) => sql`insert into goalvia.journal(qui, quoi) values(${moi.nom}, ${quoi.slice(0, 200)})`;
/** @param {Sql} sql @param {{ nom: string }} moi @param {string} quoi */
export async function modifie(sql, moi, quoi) {
  await sql`insert into goalvia.reglages(cle, valeur) values('modifie', to_jsonb(now())) on conflict (cle) do update set valeur = excluded.valeur, maj = now()`;
  await noterAction(sql, moi, quoi);
}
/** Le site doit toujours garder un joueur visible. @param {Sql} sql @param {string} genre @param {string} sauf */
export async function resteVisible(sql, genre, sauf) {
  if (genre === 'joueurs' && !(await sql`select 1 from goalvia.elements where genre = 'joueurs' and visible and slug <> ${sauf} limit 1`).length) throw new Refus('Le site doit garder au moins un joueur visible.');
}
/** Contrôle puis enregistre une fiche. Sans slug : nouvelle fiche. @param {Sql} sql @param {{ nom: string }} moi @param {string} genre @param {string} slug @param {any} donnees @returns {Promise<string>} */
export async function enregistrerFiche(sql, moi, genre, slug, donnees) {
  const propre = GENRES[genre](donnees);
  if (slug) {
    if (!(await sql`update goalvia.elements set donnees = ${sql.json(propre)}, maj = now() where genre = ${genre} and slug = ${slug} returning 1`).length) throw new Refus('Cet élément n\'existe plus. Recharge la page.');
    await modifie(sql, moi, `a modifié ${propre.nom}`); return slug;
  }
  const racine = slugifier(propre.nom) || 'fiche'; let s = racine;
  for (let i = 2; (await sql`select 1 from goalvia.elements where genre = ${genre} and slug = ${s}`).length; i++) s = `${racine}-${i}`;
  await sql`insert into goalvia.elements(genre, slug, ordre, donnees) values(${genre}, ${s}, (select coalesce(max(ordre), 0) + 1 from goalvia.elements where genre = ${genre}), ${sql.json(propre)})`;
  await modifie(sql, moi, `a ajouté ${propre.nom}`); return s;
}
