// Mesure d'audience sans cookie : ni adresse IP ni identifiant durable enregistrés (voir serveur/visites.js).
import { base } from '../serveur/base.js';
import { adresseIp, depuisApplication, limiteur, origineAdmise, reponse } from '../serveur/http.js';
import { ROBOTS, TYPES, noter } from '../serveur/visites.js';
const admis = limiteur(90, 60_000);
export function OPTIONS(req: Request) { return reponse(204, {}, req); }
export async function POST(req: Request) {
  const rien = () => reponse(204, {}, req);
  const sql = base();
  if (!sql || !origineAdmise(req) || ROBOTS.test(req.headers.get('user-agent') || 'bot') || req.headers.get('sec-gpc') === '1' || !admis(adresseIp(req))) return rien();
  try {
    const t = await req.text(); if (t.length > 2000) return rien();
    const d = JSON.parse(t); if (!TYPES.has(d?.t)) return rien();
    await noter(sql, req, d, depuisApplication(req));
  } catch (e) { console.error('Mesure non enregistrée', (e as Error).message); }
  return rien();
}
