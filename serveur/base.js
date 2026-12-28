// Accès à la base Postgres (Supabase créé depuis Vercel). Tout est rangé dans le schéma « goalvia »,
// que l'interface publique de Supabase n'expose pas : seul ce serveur peut le lire.
import postgres from 'postgres';

export function adresseBase(direct = false) {
  const e = process.env;
  const brut = direct ? e.POSTGRES_URL_NON_POOLING || e.POSTGRES_URL : e.POSTGRES_URL || e.POSTGRES_URL_NON_POOLING;
  if (!brut) return null;
  const u = new URL(brut); u.search = ''; // Vercel ajoute des options que Postgres refuse
  return u.toString();
}
/** @type {import('postgres').Sql | null} */
let client = null;
/** Connexion partagée entre les requêtes d'une même fonction. null si la base n'est pas branchée.
 * @returns {import('postgres').Sql | null} */
export function base() {
  const a = adresseBase(); if (!a) return null;
  return (client ??= connecter(a));
}
/** Rend toujours une réponse : au-delà du délai, on abandonne la connexion bloquée et la suivante repart de zéro.
 * @template T @param {Promise<T>} travail @returns {Promise<T>} */
export function dansLesTemps(travail, ms = 15_000) {
  let m; const trop = new Promise((_, non) => { m = setTimeout(() => { const c = client; client = null; c?.end({ timeout: 1 }).catch(() => {}); non(new Error('base trop lente')); }, ms); });
  return Promise.race([travail, trop]).finally(() => clearTimeout(m));
}
// max_pipeline 1 : le répartiteur de Supabase se bloque si plusieurs requêtes partent d'un coup sur une même connexion.
/** @param {string} a */
export const connecter = (a) => postgres(a, { ssl: /@(localhost|127\.0\.0\.1)/.test(a) ? false : 'require', prepare: false, max_pipeline: 1, queue_timeout: 10, max: process.env.BASE_MAX ? Number(process.env.BASE_MAX) : 5, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} });

/** Crée ou complète les tables. Peut être relancé sans risque. */
export async function preparer(sql) {
  await sql.unsafe(`
create schema if not exists goalvia;
create table if not exists goalvia.elements(genre text not null, slug text not null, ordre int not null default 0, visible boolean not null default true, donnees jsonb not null, maj timestamptz not null default now(), primary key(genre, slug));
create table if not exists goalvia.reglages(cle text primary key, valeur jsonb not null, maj timestamptz not null default now());
create table if not exists goalvia.photos(nom text primary key, type text not null, donnees bytea not null, maj timestamptz not null default now());
create table if not exists goalvia.comptes(id serial primary key, email text not null unique, nom text not null, mdp text not null, cree timestamptz not null default now(), vu timestamptz);
alter table goalvia.comptes add column if not exists protege boolean not null default false;
update goalvia.comptes set protege = true where id = (select min(id) from goalvia.comptes) and not exists (select 1 from goalvia.comptes where protege);
create table if not exists goalvia.invitations(jeton text primary key, compte int references goalvia.comptes on delete cascade, nom text not null default '', expire timestamptz not null);
create table if not exists goalvia.sessions(jeton text primary key, compte int not null references goalvia.comptes on delete cascade, expire timestamptz not null);
create table if not exists goalvia.tentatives(cle text not null, quand timestamptz not null default now());
create index if not exists tentatives_i on goalvia.tentatives(cle, quand);
create table if not exists goalvia.journal(id bigserial primary key, quand timestamptz not null default now(), qui text not null, quoi text not null);
create table if not exists goalvia.messages(id bigserial primary key, quand timestamptz not null default now(), maj timestamptz not null default now(), etat text not null default 'nouveau', donnees jsonb not null);
create table if not exists goalvia.sels(jour date primary key, sel text not null);
create table if not exists goalvia.visites(id bigserial primary key, quand timestamptz not null default now(), visiteur text not null, type text not null, page text not null default '', joueur text, source text not null, pays text, ville text, appareil text not null, langue text, app boolean not null default false);
create index if not exists visites_q on goalvia.visites(quand);
create index if not exists visites_v on goalvia.visites(visiteur, quand);
create index if not exists visites_j on goalvia.visites(joueur, quand);
create table if not exists goalvia.liens(code text primary key, nom text not null, cible text not null, cree timestamptz not null default now());
create table if not exists goalvia.propositions(id serial primary key, quand timestamptz not null default now(), auto boolean not null default false, genre text not null, slug text not null default '', champs jsonb not null, raison text not null default '', avec_photo boolean not null default false, photo_type text, photo bytea, etat text not null default 'attente');
create table if not exists goalvia.ia_appels(id bigserial primary key, quand timestamptz not null default now(), modele text not null default '', entree int not null default 0, sortie int not null default 0, ok boolean not null default false);
`);
  // Ceinture et bretelles : même si le schéma était exposé un jour, aucune ligne ne serait lisible.
  for (const t of ['elements', 'reglages', 'photos', 'comptes', 'invitations', 'sessions', 'tentatives', 'journal', 'messages', 'sels', 'visites', 'liens', 'propositions', 'ia_appels']) await sql.unsafe(`alter table goalvia.${t} enable row level security`);
}
