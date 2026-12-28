// Reçoit le formulaire (site et application) et l'envoie à l'adresse de l'agence.
// Variables Vercel : RESEND_API_KEY (obligatoire), CONTACT_TO et CONTACT_FROM (facultatives).
const ORIGINES = new Set(['https://www.goalviaagency.com', 'https://goalviaagency.com', 'capacitor://localhost', 'https://localhost']);
const PROFILS: Record<string, string> = { joueur: 'Joueur', club: 'Club', parent: 'Parent ou représentant légal', partenaire: 'Partenaire', media: 'Média' };
const passages = new Map<string, number[]>();

function reponse(statut: number, corps: object, origine: string | null) {
  const h: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origine && ORIGINES.has(origine)) { h['Access-Control-Allow-Origin'] = origine; h['Access-Control-Allow-Headers'] = 'Content-Type'; h['Access-Control-Allow-Methods'] = 'POST, OPTIONS'; }
  return new Response(statut === 204 ? null : JSON.stringify(corps), { status: statut, headers: h });
}

export function OPTIONS(req: Request) { return reponse(204, {}, req.headers.get('origin')); }

export async function POST(req: Request) {
  const origine = req.headers.get('origin');
  if (origine && !ORIGINES.has(origine) && new URL(origine).host !== req.headers.get('host')) return reponse(403, { erreur: 'origine' }, null);

  const ip = req.headers.get('x-real-ip') || 'inconnue', t = Date.now();
  const recents = (passages.get(ip) || []).filter((x) => t - x < 600_000);
  if (recents.length >= 5) return reponse(429, { erreur: 'trop de messages' }, origine);
  passages.set(ip, [...recents, t]);
  if (passages.size > 5000) passages.clear();

  let d: Record<string, unknown>;
  try { d = await req.json(); } catch { return reponse(400, { erreur: 'format' }, origine); }
  if (!d || typeof d !== 'object') return reponse(400, { erreur: 'format' }, origine);
  const v = (k: string, max: number) => (typeof d[k] === 'string' ? (d[k] as string).trim().slice(0, max) : '');
  const ligne = (k: string, max: number) => v(k, max).replace(/[\r\n\t]+/g, ' ');

  // Robots : champ caché rempli ou envoi en moins de 2 secondes. On répond « ok » sans rien envoyer.
  if (v('site_web', 50) || Number(d.duree) < 2000) return reponse(200, { ok: true }, origine);

  const nom = ligne('nom', 120), email = ligne('email', 200), message = v('message', 10_000), profil = ligne('profil', 20), naissance = ligne('naissance', 10);
  if (!nom || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !Object.hasOwn(PROFILS, profil) || !d.accord) return reponse(400, { erreur: 'champs' }, origine);
  if (profil === 'joueur' && naissance) {
    const n = new Date(naissance), limite = new Date(); limite.setFullYear(limite.getFullYear() - 18);
    if (Number.isNaN(n.getTime()) || n > limite) return reponse(422, { erreur: 'mineur' }, origine);
  }

  const cle = process.env.RESEND_API_KEY;
  if (!cle) { console.error('RESEND_API_KEY absente : message non envoyé'); return reponse(503, { erreur: 'configuration' }, origine); }
  const texte = [['Profil', PROFILS[profil]], ['Nom', nom], ['E-mail', email], ['Téléphone', ligne('telephone', 40)], ['Dossiers demandés', ligne('joueurs', 600)], ['Date de naissance', naissance], ['Poste', ligne('poste', 60)], ['Club actuel', ligne('club', 120)], ['Lien', ligne('lien', 500)]]
    .filter(([, x]) => x).map(([k, x]) => `${k} : ${x}`).join('\n') + `\n\n${message}\n`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.CONTACT_FROM || 'Site GoalVia Agency <site@goalviaagency.com>', to: [process.env.CONTACT_TO || 'info@goalviaagency.com'], reply_to: email, subject: `${PROFILS[profil]} : ${nom}`, text: texte }),
  }).catch(() => null);
  if (!r?.ok) { console.error('Envoi refusé', r?.status); return reponse(502, { erreur: 'envoi' }, origine); }
  return reponse(200, { ok: true }, origine);
}
