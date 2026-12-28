import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const ORIGINES = new Set(['https://www.goalviaagency.com', 'https://goalviaagency.com', 'https://goalvia-agency.vercel.app', 'capacitor://localhost', 'https://localhost']);
const APPLICATION = new Set(['capacitor://localhost', 'https://localhost']);
export const empreinte = (s) => createHash('sha256').update(s).digest('hex');
export const jeton = () => randomBytes(32).toString('base64url');
export const adresseIp = (req) => req.headers.get('x-real-ip') || 'inconnue';
export function memeSite(req) { const o = req.headers.get('origin'); try { return !!o && new URL(o).host === req.headers.get('host'); } catch { return false; } }
export const origineAdmise = (req) => { const o = req.headers.get('origin'); return !o || ORIGINES.has(o) || memeSite(req); };
export const depuisApplication = (req) => APPLICATION.has(req.headers.get('origin') || '');
export function reponse(statut, corps, req, entetes = {}) {
  const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...entetes }, o = req?.headers.get('origin');
  if (o && ORIGINES.has(o)) { h['Access-Control-Allow-Origin'] = o; h['Access-Control-Allow-Headers'] = 'Content-Type'; h['Access-Control-Allow-Methods'] = 'POST, OPTIONS'; }
  return new Response(statut === 204 ? null : JSON.stringify(corps), { status: statut, headers: h });
}
const deriver = promisify(scrypt), COUT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export async function chiffrerMotDePasse(m) { const sel = randomBytes(16); return `${sel.toString('base64')}.${(await deriver(m.normalize('NFKC'), sel, 32, COUT)).toString('base64')}`; }
export async function verifierMotDePasse(m, enregistre) { const [s, h] = enregistre.split('.').map((x) => Buffer.from(x, 'base64')); return timingSafeEqual(h, await deriver(m.normalize('NFKC'), s, 32, COUT)); }
/** Limite simple par adresse, propre à chaque instance du serveur. */
export function limiteur(max, ms) {
  const vus = new Map();
  return (cle) => { const t = Date.now(), l = (vus.get(cle) || []).filter((x) => t - x < ms); if (l.length >= max) return false; l.push(t); if (vus.size > 5000) vus.clear(); vus.set(cle, l); return true; };
}
