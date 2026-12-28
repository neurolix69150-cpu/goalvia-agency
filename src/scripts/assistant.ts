/* Onglet Assistant : demander, comparer, accepter. Tout texte venu de l'IA passe par h() : jamais de HTML injecté. */
type Outils = { h: (b: string, a?: Record<string, any>, ...e: any[]) => any; dire: (t: string, mauvais?: boolean) => void; essayer: (f: () => Promise<void>, b?: HTMLButtonElement) => Promise<void>; etat: () => any; recharger: () => Promise<void>; ouvrirFiche: (genre: string, e: any) => void; aller: (onglet: string) => void; urlPhoto: (nom: string) => string; quand: (d: string) => string; sessionFinie: () => void; actif: () => boolean };
type Photo = { image: ImageBitmap; url: string; envoi: string };
const NOMS: Record<string, string> = { nom: 'Nom', poste: 'Poste', ligne: 'Catégorie', nationalite: 'Nationalité', club: 'Club', libre: 'Joueur libre', vedette: 'Sur l\'accueil', texte: 'Présentation', parcours: 'Parcours', trajet: 'Étapes sur la carte', transfermarkt: 'Transfermarkt', videos: 'Vidéos', visible: 'Visible sur le site', role: 'Rôle', groupe: 'Groupe', texte_en: 'Présentation en anglais', role_en: 'Rôle en anglais', nom_en: 'Nom en anglais' };
const GENRE: Record<string, string> = { joueurs: 'joueur', equipe: 'membre', services: 'service' }, PREFIXE: Record<string, string> = { joueurs: 'joueur', equipe: 'equipe' };
let questions: string[] = [], photos: Photo[] = [], brouillon = '', occupe = false;

export async function vueAssistant(zone: HTMLElement, o: Outils) {
  const { h, dire, essayer } = o;
  const appel = async (a: string, corps?: any, brut?: Blob): Promise<any> => {
    let r: Response;
    try { r = await fetch(`/api/assistant?a=${a}`, corps === undefined && !brut ? { signal: AbortSignal.timeout(25_000) } : { signal: AbortSignal.timeout(62_000), method: 'POST', headers: brut ? {} : { 'Content-Type': 'application/json' }, body: brut ?? JSON.stringify(corps) }); } catch { throw new Error('Pas de réponse. Vérifie ta connexion internet et réessaie.'); }
    const d = await r.json().catch(() => ({})); if (!r.ok) { if (r.status === 401) o.sessionFinie(); throw new Error(d.erreur || (r.status === 413 ? 'Trop de photos d\'un coup. Envoie-les en deux fois.' : 'L\'assistant a mis trop de temps. Réessaie avec moins de choses à la fois.')); }
    return d;
  };
  const retour = h('div', { class: 'retour', 'aria-live': 'polite' }), apercus = h('div', { class: 'apercus' }), attente = h('section', { class: 'bloc' }), aFaire = h('section', { class: 'bloc' }), reglage = h('section', { class: 'bloc' });
  const texte = h('textarea', { rows: 4, maxlength: 6000, 'aria-label': 'Ta demande', placeholder: 'Exemple : mets cette photo pour Mamady Oulare, Ibrahima Condé a signé à l\'AS Kaloum, et corrige le texte de Jude.', value: brouillon, oninput: () => { brouillon = texte.value; } });
  const envoyer = h('button', { type: 'submit', class: 'btn' }, 'Envoyer');
  const montrerRetour = () => retour.replaceChildren(...(occupe ? [h('p', { class: 'pense' }, h('i', { class: 'rond tourne' }), 'Préparation des changements…')] : questions.length ? [h('strong', {}, 'À préciser, puis renvoie :'), h('ul', {}, questions.map((q) => h('li', {}, q)))] : []));
  const montrerPhotos = () => apercus.replaceChildren(...photos.map((p, i) => h('figure', {}, h('img', { src: p.url, alt: `Photo ${i + 1}` }), h('button', { type: 'button', class: 'croix', 'aria-label': `Retirer la photo ${i + 1}`, onclick: () => { URL.revokeObjectURL(p.url); photos.splice(i, 1); montrerPhotos(); } }, '×'))));
  const fichier = h('input', { type: 'file', multiple: true, accept: 'image/jpeg,image/png,image/webp', class: 'cache', onchange: () => essayer(async () => { const l = [...fichier.files]; fichier.value = ''; for (const f of l) { if (photos.length >= 4) { dire('Quatre photos au maximum par demande.', true); break; } photos.push(await preparer(f)); } montrerPhotos(); }) });
  const formulaire = h('form', { onsubmit: (e: SubmitEvent) => { e.preventDefault(); if (occupe) return; if (!texte.value.trim() && !photos.length) return dire('Écris ta demande ou ajoute une photo.', true); lancer(); } }, texte, apercus, h('div', { class: 'boutons' }, envoyer, h('label', { class: 'btn clair' }, fichier, 'Ajouter des photos')));

  async function lancer() {
    const demande = texte.value.trim(), jointes = [...photos];
    questions = []; occupe = true; envoyer.disabled = true; montrerRetour();
    try {
      const r = await appel('demander', { texte: demande, images: jointes.map((p) => p.envoi) });
      const rates: string[] = [];
      for (const c of r.creees) if (c.photo) try { await appel(`photo&id=${c.id}`, undefined, await recadrer(jointes[c.photo - 1].image, c)); } catch (e) { rates.push((e as Error).message); await appel('refuser', { ids: [c.id] }).catch(() => {}); }
      // Les photos non utilisées et la demande restent là s'il manque une information.
      const prises = new Set(r.creees.map((c: any) => c.photo).filter(Boolean)); jointes.forEach((p, i) => { if (prises.has(i + 1)) { URL.revokeObjectURL(p.url); photos = photos.filter((x) => x !== p); } });
      questions = r.questions; if (!questions.length) { brouillon = ''; texte.value = ''; }
      if (!rates.length) dire(r.creees.length ? `${r.creees.length} changement${r.creees.length > 1 ? 's' : ''} à valider.` : questions.length ? 'Il manque une information.' : 'Aucun changement trouvé.', !r.creees.length);
      if (rates.length) dire(rates[0], true);
    } catch (e) { dire((e as Error).message, true); }
    finally { occupe = false; envoyer.disabled = false; }
    if (o.actif()) await o.recharger().catch((e) => dire(e.message, true)); // redessine l'onglet et le compteur du menu
  }

  const valeur = (c: string, f: any, visible: any) => { const v = c === 'visible' ? visible !== false : c.endsWith('_en') ? f?.en?.[c.slice(0, -3)] : f?.[c]; if (['libre', 'vedette', 'visible'].includes(c)) return v ? 'Oui' : 'Non'; if (c === 'videos') return (v || []).map((x: any) => x.titre || x.id).join('\n'); return Array.isArray(v) ? v.join('\n') : v || ''; };
  function carte(p: any) {
    const nom = p.apres?.nom || p.avant?.nom || p.champs.nom, neuf = !p.slug, lignes = Object.keys(p.champs), actuelle = p.slug && PREFIXE[p.genre] && o.urlPhoto(`${PREFIXE[p.genre]}-${p.slug}`);
    const decider = (a: string) => (e: Event) => essayer(() => valider(a, [p.id]), e.currentTarget as HTMLButtonElement);
    return h('li', { class: 'proposition' }, h('div', { class: 'tete' }, h('h4', {}, neuf ? `Nouveau ${GENRE[p.genre]} : ${nom}` : nom), p.auto && h('em', {}, 'Relecture')), p.raison && h('p', { class: 'aide' }, p.raison),
      p.avec_photo && h('div', { class: 'photos-compare' }, actuelle && h('figure', {}, h('img', { src: actuelle, alt: 'Photo actuelle' }), h('figcaption', {}, 'Avant')), h('figure', {}, p.photo_recue ? h('img', { src: `/api/assistant?a=photo&id=${p.id}`, alt: 'Nouvelle photo' }) : h('p', { class: 'aide' }, 'Photo non reçue'), h('figcaption', {}, 'Après'))),
      lignes.length > 0 && h('dl', {}, lignes.map((c) => { const apres = c === 'visible' ? (/^oui$/i.test(p.champs.visible.trim()) ? 'Oui' : 'Non') : valeur(c, p.apres, true), avant = neuf ? '' : valeur(c, p.avant, p.visible); return h('div', {}, h('dt', {}, NOMS[c] || c), h('dd', {}, avant && h('del', {}, avant), h('ins', {}, apres || 'Vide'))); })),
      p.probleme && h('p', { class: 'erreur' }, p.probleme),
      h('div', { class: 'boutons' }, h('button', { type: 'button', class: 'btn', disabled: !!p.probleme || (p.avec_photo && !p.photo_recue), onclick: decider('accepter') }, 'Accepter'), h('button', { type: 'button', class: 'btn clair', onclick: decider('refuser') }, 'Refuser')));
  }
  async function valider(a: string, ids: number[]) {
    const r = await appel(a, { ids }); if (r.erreurs?.length) dire(r.erreurs[0], true); else dire(a === 'accepter' ? 'Enregistré. Appuie sur Publier pour le mettre sur le site.' : 'Proposition refusée.');
    await o.recharger();
  }
  async function charger() {
    const e = await appel('etat'), D = o.etat(); if (!o.actif() || !D) return;
    const l = e.propositions, bons = l.filter((p: any) => !p.probleme && (!p.avec_photo || p.photo_recue));
    attente.replaceChildren(h('div', { class: 'tete' }, h('h3', {}, l.length ? `À valider (${l.length})` : 'À valider'), bons.length > 1 && h('button', { type: 'button', class: 'btn clair', onclick: (ev: Event) => essayer(() => valider('accepter', bons.map((p: any) => p.id)), ev.currentTarget as HTMLButtonElement) }, 'Tout accepter') || ''), l.length ? h('ul', { class: 'propositions' }, l.map(carte)) : h('p', { class: 'aide' }, 'Rien à valider. Écris une demande au-dessus.'));
    const manques = manquants(D), sansReponse = D.nouveaux;
    aFaire.replaceChildren(h('h3', {}, 'À compléter'), manques.length || sansReponse ? h('ul', { class: 'manques' }, sansReponse > 0 && h('li', {}, h('button', { type: 'button', onclick: () => o.aller('messages') }, h('strong', {}, 'Messages'), h('span', {}, `${sansReponse} sans réponse`))), manques.map((m) => h('li', {}, h('button', { type: 'button', onclick: () => o.ouvrirFiche(m.genre, m.e) }, h('strong', {}, m.e.nom), h('span', {}, m.quoi.join(', ')))))) : h('p', { class: 'aide' }, 'Toutes les fiches visibles sont complètes.'));
    const cle = h('input', { type: 'password', autocomplete: 'off', required: true, placeholder: 'Colle ta clé ici', 'aria-label': 'Clé Gemini' }), bCle = h('button', { type: 'submit', class: 'btn' }, 'Brancher');
    const formCle = e.gereCle && h('form', { class: 'enligne', onsubmit: (ev: SubmitEvent) => { ev.preventDefault(); essayer(async () => { await appel('cle', { cle: cle.value }); dire('Gemini est branché.'); await o.recharger(); }, bCle); } }, cle, bCle);
    const obtenir = h('a', { href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener' }, 'Créer une clé gratuite chez Google');
    if (!e.branchee) attente.before(reglage);
    if (!e.branchee) return reglage.replaceChildren(h('h3', {}, 'Brancher Gemini'), h('p', { class: 'aide' }, e.gereCle ? 'Crée la clé, copie-la, puis colle-la ici. Elle ne sera plus jamais affichée.' : 'Demande au superadmin de brancher la clé Gemini.'), e.gereCle && obtenir || '', formCle || '');
    reglage.replaceChildren(h('h3', {}, 'Gemini'), h('p', { class: 'aide' }, `Branché. ${e.utilisees} demande${e.utilisees > 1 ? 's' : ''} sur ${e.limite} ces dernières 24 heures. ${e.relecture ? `Dernière relecture : ${o.quand(e.relecture)}.` : 'Aucune relecture pour le moment.'}`),
      h('div', { class: 'boutons' }, h('button', { type: 'button', class: 'btn clair', onclick: (ev: Event) => essayer(async () => { const r = await appel('relire', {}); dire(r.proposees ? `${r.proposees} correction${r.proposees > 1 ? 's' : ''} proposée${r.proposees > 1 ? 's' : ''}.` : 'Rien à corriger.'); await o.recharger(); }, ev.currentTarget as HTMLButtonElement) }, 'Relire les fiches maintenant')), h('p', { class: 'aide' }, 'Chaque matin, l\'assistant relit seul les fiches qui ont changé. Les messages reçus ne sont jamais envoyés à l\'IA.'), e.gereCle && h('details', {}, h('summary', {}, 'Changer la clé'), obtenir, formCle) || '');
  }
  zone.replaceChildren(h('div', { class: 'tete' }, h('h2', {}, 'Assistant')), h('section', { class: 'bloc' }, h('p', { class: 'aide' }, 'Écris tout ce qu\'il faut changer dans un seul message. Rien ne change sur le site avant ton accord.'), formulaire, retour), attente, aFaire, reglage);
  attente.append(h('p', { class: 'aide' }, 'Chargement…')); montrerRetour(); montrerPhotos(); envoyer.disabled = occupe; essayer(charger);
}

function manquants(D: any) {
  const l: { genre: string; e: any; quoi: string[] }[] = [];
  for (const genre of ['joueurs', 'equipe']) for (const e of D[genre]) { if (!e.visible) continue; const quoi: string[] = []; if (!D.photos[`${PREFIXE[genre]}-${e.slug}`]) quoi.push('photo'); if ((e.texte || '').length < 80) quoi.push('texte trop court'); if (!e.en?.texte) quoi.push('texte anglais'); if (genre === 'joueurs') { if (!e.club) quoi.push('club'); if (!e.transfermarkt) quoi.push('Transfermarkt'); if (!e.videos?.length) quoi.push('vidéo'); } if (quoi.length) l.push({ genre, e, quoi }); }
  return l;
}
async function versFichier(toile: HTMLCanvasElement, max: number): Promise<Blob> { for (const [t, q] of [['image/webp', .85], ['image/webp', .7], ['image/jpeg', .85], ['image/jpeg', .7], ['image/jpeg', .5]] as const) { const b = await new Promise<Blob | null>((r) => toile.toBlob(r, t, q)); if (b && b.type === t && b.size < max) return b; } throw new Error('La photo n\'a pas pu être préparée.'); }
async function preparer(f: File): Promise<Photo> {
  let image: ImageBitmap; try { image = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { throw new Error('Photo illisible. Choisis un fichier JPG, PNG ou WebP.'); }
  const k = Math.min(1, 1400 / Math.max(image.width, image.height)), c = document.createElement('canvas'); c.width = Math.round(image.width * k); c.height = Math.round(image.height * k); const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(image, 0, 0, c.width, c.height);
  const b = await versFichier(c, 700_000), envoi = await new Promise<string>((ok, non) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = non; r.readAsDataURL(b); });
  return { image, url: URL.createObjectURL(b), envoi };
}
/** Plus grand cadre au bon format dans la zone propre, centré sur la tête. */
export function cadrer(W: number, H: number, ratio: number, zone: any, visage: any) {
  const lire = (z: any) => { const v = ['gauche', 'haut', 'droite', 'bas'].map((k) => Math.min(1000, Math.max(0, Number(z?.[k]) || 0)) / 1000); return v[2] - v[0] > .03 && v[3] - v[1] > .03 ? { g: v[0] * W, h: v[1] * H, d: v[2] * W, b: v[3] * H } : null; };
  let z = lire(zone) || { g: 0, h: 0, d: W, b: H }; const t = lire(visage);
  if (t && (t.g < z.g - W * .02 || t.d > z.d + W * .02 || t.h < z.h - H * .02 || t.b > z.b + H * .02)) z = { g: Math.min(z.g, t.g), h: Math.min(z.h, t.h), d: Math.max(z.d, t.d), b: Math.max(z.b, t.b) };
  const l = Math.min(z.d - z.g, (z.b - z.h) * ratio), ht = l / ratio, borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  return { x: borne((t ? (t.g + t.d) / 2 : (z.g + z.d) / 2) - l / 2, z.g, z.d - l), y: borne(t ? t.h - ht * .06 : z.h, z.h, z.b - ht), l, h: ht };
}
async function recadrer(i: ImageBitmap, c: any): Promise<Blob> {
  const r = cadrer(i.width, i.height, c.ratio, c.zone, c.visage), l = Math.round(Math.min(1000, r.l)), t = document.createElement('canvas'); t.width = l; t.height = Math.round(l / c.ratio);
  const x = t.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.fillStyle = '#EEF1F8'; x.fillRect(0, 0, t.width, t.height); x.drawImage(i, r.x, r.y, r.l, r.h, 0, 0, t.width, t.height); return versFichier(t, 1_900_000);
}
