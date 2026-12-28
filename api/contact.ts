// Reçoit le formulaire (site et application). Le message est rangé dans l'espace admin et envoyé par e-mail.
// Variables Vercel : RESEND_API_KEY pour l'e-mail, CONTACT_TO et CONTACT_FROM facultatives.
import { base } from '../serveur/base.js';
import { origineAdmise, reponse as repondre } from '../serveur/http.js';
const PROFILS: Record<string, string> = { joueur: 'Joueur', club: 'Club', parent: 'Parent ou représentant légal', partenaire: 'Partenaire', media: 'Média' };
const passages = new Map<string, number[]>();

export function OPTIONS(req: Request) { return repondre(204, {}, req); }

export async function POST(req: Request) {
  const reponse = (statut: number, corps: object) => repondre(statut, corps, req);
  if (!origineAdmise(req)) return reponse(403, { erreur: 'origine' });

  const ip = req.headers.get('x-real-ip') || 'inconnue', t = Date.now();
  const recents = (passages.get(ip) || []).filter((x) => t - x < 600_000);
  if (recents.length >= 5) return reponse(429, { erreur: 'trop de messages' });
  passages.set(ip, [...recents, t]);
  if (passages.size > 5000) passages.clear();

  let d: Record<string, unknown>;
  try { d = await req.json(); } catch { return reponse(400, { erreur: 'format' }); }
  if (!d || typeof d !== 'object') return reponse(400, { erreur: 'format' });
  const v = (k: string, max: number) => (typeof d[k] === 'string' ? (d[k] as string).trim().slice(0, max) : '');
  const ligne = (k: string, max: number) => v(k, max).replace(/[\r\n\t]+/g, ' ');

  // Robots : champ caché rempli ou envoi en moins de 2 secondes. On répond « ok » sans rien envoyer.
  if (v('site_web', 50) || Number(d.duree) < 2000) return reponse(200, { ok: true });

  const nom = ligne('nom', 120), email = ligne('email', 200), message = v('message', 10_000), profil = ligne('profil', 20), naissance = ligne('naissance', 10);
  if (!nom || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !Object.hasOwn(PROFILS, profil) || !d.accord) return reponse(400, { erreur: 'champs' });
  if (profil === 'joueur' && naissance) {
    const n = new Date(naissance), limite = new Date(); limite.setFullYear(limite.getFullYear() - 18);
    if (Number.isNaN(n.getTime()) || n > limite) return reponse(422, { erreur: 'mineur' });
  }

  const champs = [['Profil', PROFILS[profil]], ['Nom', nom], ['E-mail', email], ['Téléphone', ligne('telephone', 40)], ['Dossiers demandés', ligne('joueurs', 600)], ['Date de naissance', naissance], ['Poste', ligne('poste', 60)], ['Club actuel', ligne('club', 120)], ['Lien', ligne('lien', 500)], ['Langue', v('langue', 5) === 'en' ? 'Anglais' : '']].filter(([, x]) => x);

  // Un seul des deux chemins suffit pour que le message ne soit pas perdu.
  let range = false; const sql = base(), cle = process.env.RESEND_API_KEY;
  if (sql) try { await sql`insert into goalvia.messages(donnees) values(${sql.json({ champs, message, email, nom, profil })})`; range = true; } catch (e) { console.error('Message non rangé', (e as Error).message); }
  if (!cle) { if (range) return reponse(200, { ok: true }); console.error('Ni base ni RESEND_API_KEY : message non envoyé'); return reponse(503, { erreur: 'configuration' }); }
  const texte = champs.map(([k, x]) => `${k} : ${x}`).join('\n') + `\n\n${message}\n`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.CONTACT_FROM || 'Site GoalVia Agency <site@goalviaagency.com>', to: [process.env.CONTACT_TO || 'info@goalviaagency.com'], reply_to: email, subject: `${PROFILS[profil]} : ${nom}`, text: texte }),
  }).catch(() => null);
  if (!r?.ok) { console.error('Envoi refusé', r?.status); if (!range) return reponse(502, { erreur: 'envoi' }); }
  return reponse(200, { ok: true });
}
