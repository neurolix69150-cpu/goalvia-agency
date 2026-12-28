import { randomBytes } from 'node:crypto';
import { empreinte } from './http.js';
export const TYPES = new Set(['page', 'fiche', 'transfermarkt', 'video', 'selection', 'dossier', 'partage', 'telephone', 'email', 'contact']);
export const ROBOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch|facebookexternalhit|whatsapp\/|vercel|scan/i;
const SITES = [[/(^|\.)google\.|googlequicksearchbox/, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)(duckduckgo|ecosia|qwant)\./, 'Autres moteurs'], [/(^|\.)yahoo\./, 'Yahoo'], [/instagram/, 'Instagram'], [/facebook|(^|\.)fb\./, 'Facebook'], [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'X (Twitter)'], [/linkedin|(^|\.)lnkd\.in$/, 'LinkedIn'], [/whatsapp|(^|\.)wa\.me$/, 'WhatsApp'], [/tiktok/, 'TikTok'], [/youtube|youtu\.be/, 'YouTube'], [/snapchat/, 'Snapchat'], [/telegram|(^|\.)t\.me$/, 'Telegram'], [/transfermarkt/, 'Transfermarkt'], [/chatgpt|openai|perplexity|claude\.ai|gemini/, 'Assistants IA'], [/mail/, 'E-mail']];
export function nommerSource(ref, utm, hote) {
  const u = String(utm || '').toLowerCase().replace(/[^a-z0-9 ._-]/g, '').slice(0, 40);
  if (u) return SITES.find(([r]) => r.test(u))?.[1] || ({ ig: 'Instagram', fb: 'Facebook' })[u] || u;
  let h; try { h = new URL(ref).hostname.replace(/^www\./, ''); } catch { return null; }
  if (!h || h === String(hote || '').replace(/^www\./, '').replace(/:\d+$/, '') || h.endsWith('goalviaagency.com') || h === 'localhost') return null;
  return SITES.find(([r]) => r.test(h))?.[1] || h.slice(0, 60);
}
export const appareil = (ua) => (/ipad|tablet|(android(?!.*mobile))/i.test(ua) ? 'Tablette' : /mobi|iphone|android/i.test(ua) ? 'Téléphone' : 'Ordinateur');
/** Sel aléatoire du jour. Il est effacé le lendemain : on ne peut plus relier une visite à une personne ni d'un jour à l'autre. */
let garde = { jour: '', sel: '' };
export async function selDuJour(sql) {
  const jour = new Date().toISOString().slice(0, 10); if (garde.jour === jour) return garde.sel;
  const [nouveau] = await sql`insert into goalvia.sels(jour, sel) values(${jour}, ${randomBytes(24).toString('hex')}) on conflict do nothing returning sel`;
  const sel = nouveau?.sel ?? (await sql`select sel from goalvia.sels where jour = ${jour}`)[0].sel;
  if (nouveau) await menage(sql, jour);
  garde = { jour, sel }; return sel;
}
/** Une fois par jour : durées de conservation annoncées dans la politique de confidentialité. */
async function menage(sql, jour) {
  await sql`delete from goalvia.sels where jour < ${jour}`;
  await sql`delete from goalvia.visites where quand < now() - interval '13 months'`;
  await sql`delete from goalvia.messages where maj < now() - interval '12 months'`;
  await sql`delete from goalvia.tentatives where quand < now() - interval '1 day'`;
  await sql`delete from goalvia.sessions where expire < now()`;
  await sql`delete from goalvia.invitations where expire < now()`;
  await sql`delete from goalvia.journal where quand < now() - interval '12 months'`;
}
export async function noter(sql, req, d, app) {
  const ua = req.headers.get('user-agent') || '', h = (k) => req.headers.get(k);
  const visiteur = empreinte(`${await selDuJour(sql)}|${h('x-real-ip')}|${ua}`).slice(0, 24);
  const joueur = /^[a-z0-9-]{1,80}$/.test(d.j || '') ? d.j : null, page = String(d.p || '').split(/[?#]/)[0].replace(/\.html$/, '').replace(/^\/index$/, '/').slice(0, 100);
  const [avant] = await sql`select count(*)::int n, (array_agg(source order by id))[1] source, (array_agg(source order by id desc) filter (where source like 'lien:%'))[1] lien from goalvia.visites where visiteur = ${visiteur} and quand > now() - interval '1 day'`;
  if (avant.n > 400) return;
  if (joueur && !(await sql`select 1 from goalvia.elements where genre = 'joueurs' and slug = ${joueur}`).length) return;
  let source = null;
  if (/^[a-z0-9-]{2,40}$/.test(d.de || '') && (await sql`select 1 from goalvia.liens where code = ${d.de}`).length) source = `lien:${d.de}`;
  source ??= avant.lien ?? nommerSource(d.r, d.u, h('host')) ?? avant.source ?? (app ? 'Application' : 'Accès direct');
  let ville = null; try { ville = decodeURIComponent(h('x-vercel-ip-city') || '').slice(0, 80) || null; } catch { /* nom illisible */ }
  const pays = /^[A-Z]{2}$/.test(h('x-vercel-ip-country') || '') ? h('x-vercel-ip-country') : null;
  const langue = (h('accept-language') || '').slice(0, 2).toLowerCase();
  await sql`insert into goalvia.visites(visiteur, type, page, joueur, source, pays, ville, appareil, langue, app) values(${visiteur}, ${d.t}, ${page}, ${joueur}, ${source}, ${pays}, ${ville}, ${appareil(ua)}, ${/^[a-z]{2}$/.test(langue) ? langue : null}, ${app})`;
}
const JOURS = new Set([1, 7, 30, 90, 365]);
export async function statistiques(sql, jours, joueur) {
  const j = JOURS.has(jours) ? jours : 30, filtre = joueur ? sql`and joueur = ${joueur}` : sql``;
  const debut = sql`(date_trunc('day', now() at time zone 'Europe/Paris') - ${j - 1} * interval '1 day') at time zone 'Europe/Paris'`;
  const p = sql`quand >= ${debut} ${filtre}`, avant = sql`quand >= ${debut} - ${j} * interval '1 day' and quand < ${debut} ${filtre}`;
  const fiche = sql`(type = 'fiche' or (type = 'page' and joueur is not null))`, vue = sql`type in ('page', 'fiche')`;
  const total = (ou) => sql`select count(distinct visiteur)::int visiteurs, (count(*) filter (where ${vue}))::int pages, (count(*) filter (where ${fiche}))::int fiches, (count(*) filter (where type in ('dossier', 'contact', 'telephone', 'email')))::int contacts from goalvia.visites where ${ou}`;
  const liste = (col, n) => sql`select ${sql(col)} nom, count(distinct visiteur)::int visiteurs, (count(*) filter (where ${vue}))::int pages from goalvia.visites where ${p} and ${sql(col)} is not null group by 1 order by 2 desc, 3 desc, 1 limit ${n}`;
  const [t, a, parJour, joueurs, sources, pays, villes, appareils, langues, pages, direct] = await Promise.all([
    total(p), total(avant),
    sql`select to_char(quand at time zone 'Europe/Paris', 'YYYY-MM-DD') jour, count(distinct visiteur)::int visiteurs, (count(*) filter (where ${vue}))::int pages from goalvia.visites where ${p} group by 1 order by 1`,
    sql`select joueur slug, (count(*) filter (where ${fiche}))::int vues, count(distinct visiteur)::int visiteurs, (count(*) filter (where type = 'transfermarkt'))::int transfermarkt, (count(*) filter (where type = 'video'))::int videos, (count(*) filter (where type = 'selection'))::int selections, (count(*) filter (where type = 'dossier'))::int dossiers, (count(*) filter (where type = 'partage'))::int partages from goalvia.visites where ${p} and joueur is not null group by 1 order by 2 desc, 3 desc`,
    liste('source', 15), liste('pays', 15), sql`select ville nom, pays, count(distinct visiteur)::int visiteurs, (count(*) filter (where ${vue}))::int pages from goalvia.visites where ${p} and ville is not null group by 1, 2 order by 3 desc, 4 desc, 1 limit 15`,
    liste('appareil', 5), liste('langue', 8),
    sql`select page nom, count(distinct visiteur)::int visiteurs, count(*)::int pages from goalvia.visites where ${p} and type = 'page' group by 1 order by 3 desc, 1 limit 15`,
    sql`select quand, type, page, joueur, source, pays, ville, appareil from goalvia.visites where true ${filtre} order by id desc limit 25`,
  ]);
  return { jours: j, aujourdhui: new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()), total: t[0], avant: a[0], parJour, joueurs, sources, pays, villes, appareils, langues, pages, direct };
}
