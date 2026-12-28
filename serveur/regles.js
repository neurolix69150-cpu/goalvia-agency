// Règles communes à l'admin et à la mise en ligne : ce qui est accepté ici ne peut pas bloquer la construction du site.
export const LIGNES = ['gardien', 'defenseurs', 'milieux', 'attaquants'];
export class Refus extends Error {}
const refuser = (m) => { throw new Refus(m); };
export const slugifier = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
export const initiales = (s) => { const m = s.trim().split(/[\s-]+/).filter(Boolean); return ((m[0]?.[0] || '') + (m.length > 1 ? m[1][0] : m[0]?.[1] || '')).toUpperCase(); };

export function texte(v, nom, max, obligatoire = false, gmailAdmis = false) {
  const s = typeof v === 'string' ? v.replace(/\r/g, '').trim() : '';
  if (!s) return obligatoire ? refuser(`Remplis « ${nom} ».`) : '';
  if (s.length > max) refuser(`« ${nom} » est trop long (${max} caractères au maximum).`);
  if (!gmailAdmis && /gmail/i.test(s)) refuser(`« ${nom} » contient une adresse Gmail. Mets-la plutôt dans Réglages, « E-mail affiché ».`);
  if (/\[[^\]]*\]|lorem ipsum/i.test(s)) refuser(`« ${nom} » contient un texte entre crochets à remplacer.`);
  if (/Goalvia|GOALVIA|Goal Via/.test(s)) refuser(`Dans « ${nom} », écris « GoalVia Agency » avec un V majuscule.`);
  return s;
}
export function lien(v, nom, hotes) {
  const s = texte(v, nom, 400); if (!s) return '';
  let u; try { u = new URL(s); } catch { refuser(`« ${nom} » doit être un lien complet qui commence par https://`); }
  if (u.protocol !== 'https:') refuser(`« ${nom} » doit commencer par https://`);
  if (hotes && !hotes.some((h) => (h.endsWith('.') ? new RegExp(`(^|\\.)${h.replace('.', '\\.')}[a-z.]{2,8}$`).test(u.hostname) : u.hostname === h || u.hostname.endsWith(`.${h}`)))) refuser(`« ${nom} » n'est pas une adresse ${hotes[0].replace(/\.$/, '')}.`);
  return u.toString();
}
export function youtube(v) {
  const s = String(v || '').trim(); if (/^[\w-]{11}$/.test(s)) return s;
  try { const u = new URL(s); const id = u.hostname === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || u.pathname.split('/').pop(); if (/(^|\.)youtube(-nocookie)?\.com$|^youtu\.be$/.test(u.hostname) && /^[\w-]{11}$/.test(id)) return id; } catch { /* message ci-dessous */ }
  refuser('Le lien de la vidéo doit venir de YouTube.');
}
const nombre = (v, a, b, d) => (Number.isFinite(Number(v)) ? Math.round(Math.min(b, Math.max(a, Number(v)))) : d);
const lignesDe = (v, nom, max) => (Array.isArray(v) ? v : []).map((x) => texte(x, nom, 80)).filter(Boolean).slice(0, max);

/** Garde seulement les champs anglais remplis. */
const anglais = (o) => { const e = Object.fromEntries(Object.entries(o).filter(([, v]) => v)); return Object.keys(e).length ? { en: e } : {}; };
export function joueur(d, lieux) {
  const nom = texte(d.nom, 'Nom', 80, true);
  if (!LIGNES.includes(d.ligne)) refuser('Choisis la catégorie du joueur.');
  const libre = !!d.libre, club = libre ? 'Libre' : texte(d.club, 'Club', 80) || null;
  const trajet = lignesDe(d.trajet, 'Étapes sur la carte', 10), inconnu = trajet.find((t) => !Object.hasOwn(lieux, t));
  if (inconnu) refuser(`« ${inconnu} » n'est pas dans la liste des lieux de la carte. Choisis une ville ou un pays proposé.`);
  const videos = (Array.isArray(d.videos) ? d.videos : []).filter((v) => v && v.id).slice(0, 8).map((v) => ({ id: youtube(v.id), titre: texte(v.titre, 'Titre de la vidéo', 120) || `${nom} en vidéo` }));
  return {
    nom, initiales: initiales(nom), ligne: d.ligne, poste: texte(d.poste, 'Poste', 60, true), nationalite: texte(d.nationalite, 'Nationalité', 60, true), club, ...(libre ? { libre: true } : {}),
    texte: texte(d.texte, 'Présentation', 900, true), parcours: lignesDe(d.parcours, 'Parcours', 20), transfermarkt: lien(d.transfermarkt, 'Lien Transfermarkt', ['transfermarkt.']), ...(videos.length ? { videos } : {}),
    terrain: [nombre(d.terrain?.[0], 6, 94, 50), nombre(d.terrain?.[1], 6, 94, 50)], trajet, ...(d.vedette ? { vedette: true } : {}), ...anglais({ texte: texte(d.en?.texte, 'Présentation en anglais', 900) }),
  };
}
export function membre(d) {
  const nom = texte(d.nom, 'Nom', 80, true);
  return { nom, initiales: initiales(nom), role: texte(d.role, 'Rôle', 80, true), groupe: texte(d.groupe, 'Groupe', 40, true), texte: texte(d.texte, 'Présentation', 600, true), ...anglais({ role: texte(d.en?.role, 'Rôle en anglais', 80), texte: texte(d.en?.texte, 'Présentation en anglais', 600) }) };
}
export const ICONES = [
  ['Bouclier', 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4'], ['Contrat', 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h6M9 16h3M13 17.5l1 1 3-3'], ['Échange', 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4'],
  ['Progression', 'M4 20h4v-4h4v-4h4V8h4M16 4h4v4'], ['Loupe', 'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L21 21M10.5 8v5M8 10.5h5'], ['Étoile', 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.2L6.4 20l1.3-6.2L3 9.5l6.3-.7z'], ['Vidéo', 'M3 6h18v12H3zM10 9.5v5l4.5-2.5zM8 21h8'],
];
export function service(d) {
  const icone = String(d.icone || ''); if (!/^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]{5,400}$/.test(icone)) refuser('Choisis une icône.');
  return { nom: texte(d.nom, 'Nom', 80, true), icone, texte: texte(d.texte, 'Description', 600, true), ...anglais({ nom: texte(d.en?.nom, 'Nom en anglais', 80), texte: texte(d.en?.texte, 'Description en anglais', 600) }) };
}
export const LEGAL_REQUIS = { editeur: 'Éditeur', statut: 'Statut juridique', immatriculation: "Numéro d'immatriculation", adresse: 'Adresse', hebergeurTelephone: "Téléphone de l'hébergeur" };
export function reglages(d, avant) {
  const s = d.site || {}, l = d.legal || {}, tel = texte(s.telephone, 'Téléphone', 40, true), email = texte(s.email, 'E-mail', 120, true, true);
  if (!/^\+?[\d ().-]{6,}$/.test(tel)) refuser('Le téléphone doit contenir seulement des chiffres et des espaces.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) refuser("L'e-mail n'est pas valide.");
  const site = { ...avant.site, email, telephone: tel, telephoneLien: `tel:${tel.replace(/[^\d+]/g, '')}`, agent: texte(s.agent, "Nom de l'agent", 80, true), licence: texte(s.licence, 'Licence', 40, true),
    transfermarkt: lien(s.transfermarkt, 'Transfermarkt', ['transfermarkt.']) || avant.site.transfermarkt, youtube: lien(s.youtube, 'YouTube', ['youtube.com']) || avant.site.youtube, instagram: lien(s.instagram, 'Instagram', ['instagram.com']), facebook: lien(s.facebook, 'Facebook', ['facebook.com']), ouvert: !!s.ouvert };
  const legal = { ...avant.legal }; for (const k of ['editeur', 'statut', 'immatriculation', 'adresse', 'directeur', 'hebergeurTelephone', 'creditsPhoto']) legal[k] = texte(l[k], LEGAL_REQUIS[k] || k, 300);
  if (!legal.directeur) legal.directeur = avant.legal.directeur;
  return { site, legal };
}
/** Type réel d'une image d'après ses premiers octets. */
export function typeImage(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['image/jpeg', 'jpg'];
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return ['image/png', 'png'];
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return ['image/webp', 'webp'];
  return null;
}
