import interfaceEn from './data/interface-en.json';
import lieuxEn from './data/lieux-en.json';
import type { Joueur } from './data/joueurs';
import type { Membre, Service } from './data/equipe';
// Site en deux langues. Le français reste à la racine, l'anglais vit sous /en.
// Interface : interface-en.json. Joueurs, équipe et services : champ « en » rempli dans l'admin.
const CHEMINS: Record<string, string> = { '/': '/en', '/agence': '/en/agency', '/services': '/en/services', '/joueurs': '/en/players', '/selection': '/en/selection', '/equipe': '/en/team', '/contact': '/en/contact', '/mentions-legales': '/en/legal-notice', '/confidentialite': '/en/privacy' };
const INVERSES = Object.fromEntries(Object.entries(CHEMINS).map(([f, e]) => [e, f]));
/** Adresse anglaise d'une page française, paramètres compris. */
export function versEn(l: string) { const [, p, q] = l.match(/^([^?#]*)(.*)$/)!; return (p.startsWith('/joueurs/') ? `/en/players/${p.slice(9)}` : CHEMINS[p] ?? p) + q; }
export const versFr = (p: string) => (p.startsWith('/en/players/') ? `/joueurs/${p.slice(12)}` : INVERSES[p] ?? '/');

const POSTES: Record<string, string> = { 'Gardien de but': 'Goalkeeper', 'Gardien': 'Goalkeeper', 'Défenseur': 'Defender', 'Défenseur central': 'Centre-back', 'Latéral droit': 'Right-back', 'Latéral gauche': 'Left-back', 'Arrière droit': 'Right-back', 'Arrière gauche': 'Left-back', 'Piston droit': 'Right wing-back', 'Piston gauche': 'Left wing-back', 'Milieu': 'Midfielder', 'Milieu défensif': 'Defensive midfielder', 'Milieu central': 'Central midfielder', 'Milieu offensif': 'Attacking midfielder', 'Milieu relayeur': 'Box-to-box midfielder', 'Milieu droit': 'Right midfielder', 'Milieu gauche': 'Left midfielder', 'Ailier': 'Winger', 'Ailier droit': 'Right winger', 'Ailier gauche': 'Left winger', 'Attaquant': 'Forward', 'Second attaquant': 'Second striker', 'Avant-centre': 'Centre-forward', 'Buteur': 'Striker' };
const PAR_LIGNE = { gardien: 'Goalkeeper', defenseurs: 'Defender', milieux: 'Midfielder', attaquants: 'Forward' };
const GROUPES: Record<string, string> = { Direction: 'Management', Recruteurs: 'Scouts', 'Médical': 'Medical', Juridique: 'Legal', Communication: 'Communications', Administration: 'Administration', Partenaires: 'Partners', Conseillers: 'Advisers' };
const MOIS: Record<string, string> = { janvier: 'January', 'février': 'February', mars: 'March', avril: 'April', mai: 'May', juin: 'June', juillet: 'July', 'août': 'August', septembre: 'September', octobre: 'October', novembre: 'November', 'décembre': 'December' };
const L = lieuxEn as Record<string, string>, I = interfaceEn as Record<string, string>;
const insecables = (s: string) => s.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

export const lieuEn = (s: string) => L[s.replace('’', "'")] ?? s;
/** « AS Mangasport (Gabon) » et « Libre » */
export const clubEn = (s: string | null, libre?: boolean) => (libre || s === 'Libre' ? 'Free agent' : s?.replace(/\(([^)]+)\)/g, (_, p) => `(${lieuEn(p)})`) ?? null);
const etapeEn = (s: string) => s.replace(/^(.+?)( (?:A'?|B|U\d+|Espoirs|Olympique))?$/, (t, p, n) => (L[p] ? L[p] + (n ?? '') : t));
const videoEn = (s: string) => s.replace(/\bsaison\b/gi, 'season').replace(/ contre /g, ' v ').replace(/\ben vidéo\b/g, 'on video').replace(new RegExp(`(\\d{1,2})(?:er)? (${Object.keys(MOIS).join('|')})`, 'gi'), (_, j, m) => `${j} ${MOIS[m.toLowerCase()]}`);
function joueurEn(j: Joueur): Joueur {
  const poste = POSTES[j.poste] ?? PAR_LIGNE[j.ligne], club = clubEn(j.club, j.libre), parcours = j.parcours.map(etapeEn), pays = lieuEn(j.nationalite);
  // Sans présentation anglaise, on la compose avec les faits de la fiche : jamais de français sur la page anglaise.
  const texte = j.en?.texte || [`${poste}, ${pays}.`, j.libre ? 'Currently a free agent.' : club ? `Current club: ${club}.` : '', parcours.length ? `Career so far: ${parcours.join(', ')}.` : ''].filter(Boolean).join(' ');
  return { ...j, poste, club, nationalite: pays, parcours, texte, videos: j.videos?.map((v) => ({ ...v, titre: videoEn(v.titre) })) };
}
export function i18n(url: URL) {
  const chemin = url.pathname.replace(/\.html$/, '').replace(/\/index$/, '/').replace(/(.)\/$/, '$1') || '/', en = /^\/en(\/|$)/.test(chemin);
  /** Texte de l'interface. Une traduction oubliée arrête la construction. */
  const t = (s: string, v: Record<string, string | number> = {}) => {
    if (en && !(s in I)) throw new Error(`Traduction anglaise manquante : ${s}`);
    const r = (en ? I[s] : insecables(s)).replace(/\{(\w+)\}/g, (_, k) => String(v[k])); return r;
  };
  return {
    en, chemin, t, lien: (l: string) => (en ? versEn(l) : l), autre: en ? versFr(chemin) : versEn(chemin), lieu: (s: string) => (en ? lieuEn(s) : s), poste: (s: string) => (en ? POSTES[s] ?? s : s), groupe: (s: string) => (en ? GROUPES[s] ?? s : s),
    typo: (s: string) => (en ? s : insecables(s)), minuscule: (s: string) => s.toLowerCase(),
    joueur: (j: Joueur) => (en ? joueurEn(j) : j),
    membre: (m: Membre): Membre => (en ? { ...m, role: m.en?.role || m.role, texte: m.en?.texte || '' } : m),
    service: (s: Service): Service => (en ? { ...s, nom: s.en?.nom || s.nom, texte: s.en?.texte || (s.en?.nom ? '' : s.texte) } : s),
  };
}
