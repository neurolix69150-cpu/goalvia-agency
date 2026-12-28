/* Espace admin. Tout texte venu de la base passe par h() : jamais de HTML injecté. */
import { vueAssistant } from './assistant';
type Enfant = Node | string | number | null | undefined | false | Enfant[];
const SVG = new Set(['svg', 'path', 'circle', 'rect', 'line', 'text', 'g', 'polyline']);
function h(balise: string, attrs: Record<string, any> = {}, ...enfants: Enfant[]): any {
  const e: any = SVG.has(balise) ? document.createElementNS('http://www.w3.org/2000/svg', balise) : document.createElement(balise);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : String(v)); }
  const poser = (x: Enfant) => { if (Array.isArray(x)) x.forEach(poser); else if (x !== null && x !== undefined && x !== false) e.append(x instanceof Node ? x : String(x)); };
  poser(enfants); return e;
}
const racine = document.getElementById('admin')!, annonce = document.getElementById('annonce')!;
let minuteur = 0;
function dire(t: string, mauvais = false) { annonce.textContent = t; try { annonce.hidePopover(); annonce.showPopover(); } catch { /* vieux navigateur */ } annonce.className = `annonce vu${mauvais ? ' mauvais' : ''}`; clearTimeout(minuteur); minuteur = window.setTimeout(() => { annonce.className = 'annonce'; }, mauvais ? 7000 : 3000); }
class Erreur extends Error { constructor(m: string, public statut: number) { super(m); } }
async function api(a: string, corps?: any, brut?: Blob): Promise<any> {
  let r: Response;
  try { r = await fetch(`/api/admin?a=${a}`, corps === undefined && !brut ? { signal: AbortSignal.timeout(25_000) } : { signal: AbortSignal.timeout(40_000), method: 'POST', headers: brut ? {} : { 'Content-Type': 'application/json' }, body: brut ?? JSON.stringify(corps) }); } catch { throw new Erreur('Pas de réponse. Vérifie ta connexion internet et réessaie.', 0); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && a !== 'connexion') { connexion(); } throw new Erreur(d.erreur || 'Le serveur ne répond pas.', r.status); }
  return d;
}
const essayer = async (f: () => Promise<void>, bouton?: HTMLButtonElement) => { if (bouton) bouton.disabled = true; try { await f(); } catch (e) { dire((e as Error).message, true); } finally { if (bouton) bouton.disabled = false; } };
const nb = (n: number) => n.toLocaleString('fr-FR');
const quand = (d: string) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const pluriel = (n: number, un: string, des: string) => `${nb(n)} ${n > 1 ? des : un}`;

let D: any = null;
const ONGLETS: [string, string][] = [['stats', 'Statistiques'], ['assistant', 'Assistant'], ['joueurs', 'Joueurs'], ['equipe', 'Équipe'], ['services', 'Services'], ['messages', 'Messages'], ['reglages', 'Réglages'], ['acces', 'Accès']];
let onglet = 'stats', enLigne: string | null = null, demande = 0;

/* Connexion et première inscription */
function carteConnexion(titre: string, intro: string, champs: Enfant, bouton: string, envoyer: (d: Record<string, string>) => Promise<void>) {
  const err = h('p', { class: 'erreur', role: 'alert', hidden: true }), b = h('button', { class: 'btn', type: 'submit' }, bouton);
  racine.replaceChildren(h('main', { class: 'porte' }, h('form', { onsubmit: async (e: SubmitEvent) => { e.preventDefault(); err.hidden = true; b.disabled = true; try { await envoyer(Object.fromEntries(new FormData(e.target as HTMLFormElement)) as any); } catch (x) { err.textContent = (x as Error).message; err.hidden = false; } finally { b.disabled = false; } } },
    h('img', { src: '/logo-goalvia.webp', alt: 'GoalVia Agency', width: 480, height: 460 }), h('h2', {}, titre), intro && h('p', {}, intro), champs, err, b)));
}
const champ = (nom: string, attrs: Record<string, any>, aide = '') => h('label', {}, h('span', {}, nom), h('input', attrs), aide && h('small', {}, aide));
function connexion() {
  D = null;
  carteConnexion('Espace admin', '', [champ('E-mail', { name: 'email', type: 'email', required: true, autocomplete: 'username' }), champ('Mot de passe', { name: 'mdp', type: 'password', required: true, autocomplete: 'current-password' }), h('p', { class: 'aide' }, 'Mot de passe oublié ? Le superadmin peut te créer un nouveau lien dans Accès.')], 'Se connecter', async (d) => { await api('connexion', d); await demarrer(); });
}
async function inscription(jeton: string) {
  let i: any; try { i = await api('invitation', { jeton }); } catch (e) { connexion(); dire((e as Error).message, true); return; }
  carteConnexion(i.nouveau ? 'Crée ton accès' : 'Nouveau mot de passe', i.nouveau ? 'Choisis ton e-mail et ton mot de passe. Personne d\'autre ne les verra.' : `Compte : ${i.email}`, [
    i.nouveau && champ('Nom et prénom', { name: 'nom', required: true, value: i.nom, autocomplete: 'name', maxlength: 80 }), i.nouveau && champ('E-mail', { name: 'email', type: 'email', required: true, autocomplete: 'username' }),
    champ('Mot de passe', { name: 'mdp', type: 'password', required: true, minlength: 10, autocomplete: 'new-password' }, '10 caractères au minimum. Garde-le dans ton gestionnaire de mots de passe.')], i.nouveau ? 'Créer mon accès' : 'Enregistrer', async (d) => { await api('inscription', { ...d, jeton }); history.replaceState(null, '', '/admin'); await demarrer(); });
}

/* Cadre général */
async function demarrer() {
  D = await api('etat'); if (!D.moi) return connexion();
  try { localStorage.setItem('goalvia-interne', '1'); } catch { /* sans stockage : ses visites seront comptées */ }
  await verifierEnLigne(); cadre();
}
async function verifierEnLigne() { try { enLigne = (await (await fetch('/contenu.json', { cache: 'no-store' })).json()).genere; } catch { /* on garde l'ancienne valeur */ } }
async function recharger() { const d = await api('etat'); if (!d.moi) return connexion(); D = d; cadre(); }
let zone: HTMLElement, etatPub: HTMLElement;
function cadre() {
  zone = h('main', { class: 'zone', id: 'zone' }); etatPub = h('div', { class: 'publication' });
  racine.replaceChildren(h('div', { class: 'cadre-admin' },
    h('header', {}, h('a', { class: 'marque', href: '/', target: '_blank', rel: 'noopener', title: 'Voir le site' }, h('img', { src: '/logo-goalvia.webp', alt: 'Voir le site', width: 480, height: 460 })),
      h('nav', { 'aria-label': 'Rubriques' }, ONGLETS.map(([id, nom]) => h('button', { type: 'button', 'aria-current': id === onglet ? 'page' : null, onclick: () => { onglet = id; cadre(); scrollTo(0, 0); } }, nom, id === 'messages' && D.nouveaux > 0 && h('b', {}, D.nouveaux), id === 'assistant' && D.propositions > 0 && h('b', {}, D.propositions)))),
      h('button', { type: 'button', class: 'sortir', onclick: () => essayer(async () => { await api('deconnexion', {}); connexion(); }) }, 'Se déconnecter')),
    h('div', { class: 'corps' }, etatPub, zone)));
  racine.querySelector('nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  publication(); ({ stats: vueStats, assistant: () => { const z = zone; vueAssistant(z, { h, dire, essayer, etat: () => D, recharger, ouvrirFiche: editer, aller: (id) => { onglet = id; cadre(); scrollTo(0, 0); }, urlPhoto, quand, sessionFinie: connexion, actif: () => zone === z && onglet === 'assistant' && z.isConnected }); }, joueurs: () => vueListe('joueurs'), equipe: () => vueListe('equipe'), services: () => vueListe('services'), messages: vueMessages, reglages: vueReglages, acces: vueAcces } as Record<string, () => void>)[onglet]();
}
const attendUnePublication = () => !!D.modifie && (!enLigne || new Date(D.modifie) > new Date(enLigne));
function publication() {
  const reste = attendUnePublication();
  if (demande) etatPub.replaceChildren(h('p', {}, h('i', { class: 'rond tourne' }), 'Mise en ligne en cours, compte une à deux minutes…'));
  else if (reste) etatPub.replaceChildren(h('p', {}, h('i', { class: 'rond attend' }), 'Des changements ne sont pas encore sur le site.'), D.publication ? h('button', { type: 'button', class: 'btn', onclick: (e: Event) => essayer(publier, e.currentTarget as HTMLButtonElement) }, 'Publier') : h('button', { type: 'button', class: 'btn clair', onclick: () => { onglet = 'reglages'; cadre(); document.getElementById('crochet')?.scrollIntoView(); } }, 'Brancher le bouton Publier'));
  else etatPub.replaceChildren(h('p', {}, h('i', { class: 'rond ok' }), 'Le site est à jour.'), h('a', { href: '/', target: '_blank', rel: 'noopener' }, 'Voir le site'));
  etatPub.classList.toggle('reste', reste && !demande);
}
async function publier() {
  const r = await api('publier', {}), voulu = new Date(r.demande).getTime(); demande = Date.now(); publication();
  const suivre = async () => {
    await verifierEnLigne();
    if (enLigne && new Date(enLigne).getTime() >= voulu - 1000) { demande = 0; dire('C\'est en ligne.'); return publication(); }
    if (Date.now() - demande > 6 * 60_000) { demande = 0; publication(); return dire('La mise en ligne prend plus de temps que prévu. L\'ancienne version reste en ligne. Réessaie, puis regarde Vercel si le problème continue.', true); }
    setTimeout(suivre, 6000);
  };
  setTimeout(suivre, 12_000);
}
async function apresChangement(message: string) { dire(message); await recharger(); }
function confirmer(titre: string, texte: string, bouton: string): Promise<boolean> {
  return new Promise((ok) => {
    const d = h('dialog', { class: 'petit' }, h('h2', {}, titre), h('p', {}, texte), h('div', { class: 'boutons' }, h('button', { type: 'button', class: 'btn danger', onclick: () => { d.returnValue = 'oui'; d.close('oui'); } }, bouton), h('button', { type: 'button', class: 'btn clair', autofocus: true, onclick: () => d.close('') }, 'Annuler')));
    d.addEventListener('close', () => { ok(d.returnValue === 'oui'); d.remove(); }); document.body.append(d); d.showModal();
  });
}
async function copier(t: string, message = 'Lien copié') { try { await navigator.clipboard.writeText(t); dire(message); } catch { dire('Copie impossible. Sélectionne le lien à la main.', true); } }

/* Listes : joueurs, équipe, services */
const PREFIXE: Record<string, string> = { joueurs: 'joueur', equipe: 'equipe' };
const TITRES: Record<string, [string, string, string]> = { joueurs: ['Joueurs', 'Ajouter un joueur', 'joueur'], equipe: ['Équipe', 'Ajouter un membre', 'membre'], services: ['Services', 'Ajouter un service', 'service'] };
const LIGNES: [string, string][] = [['gardien', 'Gardien'], ['defenseurs', 'Défenseurs'], ['milieux', 'Milieux'], ['attaquants', 'Attaquants']];
const urlPhoto = (nom: string) => (D.photos[nom] ? `/api/admin?a=photo&nom=${nom}&v=${D.photos[nom]}` : '');
const vignette = (genre: string, e: any) => { const u = PREFIXE[genre] && urlPhoto(`${PREFIXE[genre]}-${e.slug}`); return genre === 'services' ? h('span', { class: 'vignette icone' }, h('svg', { viewBox: '0 0 24 24' }, h('path', { d: e.icone }))) : u ? h('img', { class: 'vignette', src: u, alt: '', loading: 'lazy' }) : h('span', { class: 'vignette' }, e.initiales); };
function vueListe(genre: string) {
  const [titre, ajouter] = TITRES[genre], liste: any[] = D[genre];
  const deplacer = (i: number, de: number) => essayer(async () => { const l = [...liste], [x] = l.splice(i, 1); l.splice(i + de, 0, x); await api('ordre', { genre, slugs: l.map((e) => e.slug) }); await recharger(); });
  zone.replaceChildren(h('div', { class: 'tete' }, h('h2', {}, titre), h('button', { type: 'button', class: 'btn', onclick: () => editer(genre) }, ajouter)),
    genre === 'joueurs' && h('p', { class: 'aide' }, 'L\'ordre ici est celui du site. Un joueur masqué reste enregistré, mais n\'apparaît nulle part.') || '',
    h('ul', { class: 'liste' }, liste.map((e, i) => h('li', { class: e.visible ? null : 'masque' },
      h('button', { type: 'button', class: 'ouvrir', onclick: () => editer(genre, e) }, vignette(genre, e), h('span', {}, h('strong', {}, e.nom), h('small', {}, genre === 'joueurs' ? [e.poste, e.club || 'Club masqué'].join(' · ') : genre === 'equipe' ? `${e.role} · ${e.groupe}` : e.texte)), !e.visible && h('em', {}, 'Masqué'), !e.en?.texte && h('em', {}, 'Anglais à compléter'), e.vedette && h('em', {}, 'Accueil')),
      h('div', { class: 'ordre' }, h('button', { type: 'button', disabled: i === 0, 'aria-label': `Monter ${e.nom}`, onclick: () => deplacer(i, -1) }, '↑'), h('button', { type: 'button', disabled: i === liste.length - 1, 'aria-label': `Descendre ${e.nom}`, onclick: () => deplacer(i, 1) }, '↓'))))));
}
const POSTES: [string, string, number, number][] = [['Gardien de but', 'gardien', 50, 91], ['Défenseur central', 'defenseurs', 50, 77], ['Latéral droit', 'defenseurs', 86, 70], ['Latéral gauche', 'defenseurs', 14, 70], ['Milieu défensif', 'milieux', 50, 62], ['Milieu central', 'milieux', 50, 50], ['Milieu offensif', 'milieux', 50, 37], ['Ailier droit', 'attaquants', 84, 24], ['Ailier gauche', 'attaquants', 15, 24], ['Avant-centre', 'attaquants', 50, 11]];
const saisie = (nom: string, v: any, attrs: Record<string, any> = {}, aide = '') => h('label', { class: attrs.large ? 'large' : null }, h('span', {}, nom), attrs.rows ? h('textarea', { ...attrs, value: v ?? '' }) : h('input', { ...attrs, value: v ?? '' }), aide && h('small', {}, aide));
const enListe = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

function editer(genre: string, e: any = null) {
  const neuf = !e, d = e || { visible: true, parcours: [], trajet: [], videos: [], terrain: [50, 50], groupe: 'Recruteurs', role: 'Recruteur', icone: D.icones[0][1] };
  const photo = PREFIXE[genre] ? choixPhoto(neuf ? '' : `${PREFIXE[genre]}-${e.slug}`, genre === 'joueurs' ? 4 / 5 : 1) : null;
  let champs: Enfant, lireChamps: () => any;
  if (genre === 'joueurs') {
    let terrain: [number, number] = [...d.terrain] as any;
    const v: Record<string, any> = {
      nom: saisie('Nom et prénom', d.nom, { required: true, maxlength: 80 }), poste: saisie('Poste', d.poste, { required: true, list: 'postes', maxlength: 60 }), nationalite: saisie('Nationalité (pays)', d.nationalite, { required: true, list: 'lieux', maxlength: 60 }),
      club: saisie('Club actuel', d.libre ? '' : d.club, { maxlength: 80 }, 'Exemple : AS Mangasport (Gabon). Vide : le club n\'est pas affiché.'), texte: saisie('Présentation', d.texte, { rows: 5, required: true, maxlength: 900, large: true }, 'Deux ou trois phrases. Écris seulement ce qui est vérifié.'),
      en: saisie('Présentation en anglais', d.en?.texte, { rows: 5, maxlength: 900, large: true, lang: 'en' }, 'Vide : le site anglais affiche une phrase simple avec le poste, le pays et le parcours. Le poste et les pays se traduisent seuls.'),
      parcours: saisie('Parcours, un club par ligne', d.parcours.join('\n'), { rows: 5 }), trajet: saisie('Étapes sur la carte, une par ligne', d.trajet.join('\n'), { rows: 5 }, 'Pays ou grandes villes. Il faut deux étapes pour tracer une ligne sur l\'accueil.'), transfermarkt: saisie('Lien Transfermarkt', d.transfermarkt, { type: 'url', placeholder: 'https://www.transfermarkt.fr/…', large: true }),
    };
    const val = (k: string) => v[k].querySelector('input,textarea').value.trim();
    const ligne = h('select', {}, LIGNES.map(([id, n]) => h('option', { value: id, selected: d.ligne === id }, n))), libre = h('input', { type: 'checkbox', checked: !!d.libre }), vedette = h('input', { type: 'checkbox', checked: !!d.vedette });
    const point = h('circle', { r: 4, class: 'point' }), placer = () => { point.setAttribute('cx', terrain[0] * .68); point.setAttribute('cy', terrain[1]); }; placer();
    const pre = h('svg', { viewBox: '0 0 68 100', class: 'pre', role: 'img', 'aria-label': 'Position sur le terrain. Touche le terrain pour déplacer le point.', onclick: (ev: MouseEvent) => { const r = pre.getBoundingClientRect(); terrain = [Math.round((ev.clientX - r.left) / r.width * 100), Math.round((ev.clientY - r.top) / r.height * 100)]; placer(); } }, h('path', { d: 'M1 1h66v98H1zM1 50h66M14 1v15h40V1M14 99V84h40v15' }), point);
    v.poste.querySelector('input').addEventListener('change', () => { const p = POSTES.find(([n]) => n === val('poste')); if (p) { ligne.value = p[1]; terrain = [p[2], p[3]]; placer(); } });
    const clubEtat = () => { v.club.querySelector('input').disabled = libre.checked; }; libre.addEventListener('change', clubEtat); clubEtat();
    const videos = h('div', { class: 'videos' }), ligneVideo = (x: any = {}) => { const l = h('div', { class: 'video' }, h('input', { type: 'text', placeholder: 'Lien YouTube', 'aria-label': 'Lien YouTube', value: x.id ? `https://youtu.be/${x.id}` : '' }), h('input', { type: 'text', placeholder: 'Titre', 'aria-label': 'Titre de la vidéo', maxlength: 120, value: x.titre || '' }), h('button', { type: 'button', class: 'croix', 'aria-label': 'Retirer cette vidéo', onclick: () => l.remove() }, '×')); videos.append(l); };
    (d.videos || []).forEach(ligneVideo);
    champs = [v.nom, v.poste, h('label', {}, h('span', {}, 'Catégorie'), ligne), v.nationalite, v.club, h('div', { class: 'cases' }, h('label', { class: 'case' }, libre, 'Joueur libre'), h('label', { class: 'case' }, vedette, 'Afficher sur l\'accueil')), v.texte, v.en, v.parcours, v.trajet, v.transfermarkt,
      h('div', { class: 'large' }, h('span', { class: 'etiquette' }, 'Vidéos'), videos, h('button', { type: 'button', class: 'btn clair', onclick: () => ligneVideo() }, 'Ajouter une vidéo')), h('div', { class: 'large' }, h('span', { class: 'etiquette' }, 'Position sur le terrain'), h('small', {}, 'Touche le terrain pour déplacer le point. L\'attaque est en haut.'), pre),
      h('datalist', { id: 'postes' }, POSTES.map(([n]) => h('option', { value: n }))), h('datalist', { id: 'lieux' }, D.lieux.map((n: string) => h('option', { value: n })))];
    lireChamps = () => ({ nom: val('nom'), poste: val('poste'), ligne: ligne.value, nationalite: val('nationalite'), club: val('club'), libre: libre.checked, vedette: vedette.checked, texte: val('texte'), en: { texte: val('en') }, parcours: enListe(val('parcours')), trajet: enListe(val('trajet')), transfermarkt: val('transfermarkt'), terrain, videos: [...videos.querySelectorAll('.video')].map((l: any) => ({ id: l.children[0].value.trim(), titre: l.children[1].value.trim() })).filter((x) => x.id) });
  } else if (genre === 'equipe') {
    const v = { nom: saisie('Nom et prénom', d.nom, { required: true, maxlength: 80 }), role: saisie('Rôle', d.role, { required: true, maxlength: 80 }), groupe: saisie('Groupe', d.groupe, { required: true, list: 'groupes', maxlength: 40 }, 'Direction, Recruteurs, ou un nouveau groupe : il aura sa propre rubrique sur la page.'), texte: saisie('Présentation', d.texte, { rows: 4, required: true, maxlength: 600, large: true }), roleEn: saisie('Rôle en anglais', d.en?.role, { maxlength: 80, lang: 'en' }), texteEn: saisie('Présentation en anglais', d.en?.texte, { rows: 4, maxlength: 600, large: true, lang: 'en' }, 'Vide : le site anglais affiche seulement le nom et le rôle.') };
    champs = [v.nom, v.role, v.groupe, v.roleEn, v.texte, v.texteEn, h('datalist', { id: 'groupes' }, [...new Set(D.equipe.map((m: any) => m.groupe))].map((g: any) => h('option', { value: g })))];
    lireChamps = () => { const { roleEn, texteEn, ...x } = Object.fromEntries(Object.entries(v).map(([k, y]) => [k, y.querySelector('input,textarea').value])); return { ...x, en: { role: roleEn, texte: texteEn } }; };
  } else {
    const v = { nom: saisie('Nom du service', d.nom, { required: true, maxlength: 80, large: true }), texte: saisie('Description', d.texte, { rows: 4, required: true, maxlength: 600, large: true }), nomEn: saisie('Nom en anglais', d.en?.nom, { maxlength: 80, large: true, lang: 'en' }), texteEn: saisie('Description en anglais', d.en?.texte, { rows: 4, maxlength: 600, large: true, lang: 'en' }, 'Vide : le site anglais affiche le texte français.') };
    const icones = D.icones.some(([, p]: any) => p === d.icone) ? D.icones : [['Actuelle', d.icone], ...D.icones];
    const choix = h('fieldset', { class: 'icones large' }, h('legend', {}, 'Icône'), icones.map(([n, p]: any) => h('label', { title: n }, h('input', { type: 'radio', name: 'icone', value: p, checked: p === d.icone, 'aria-label': n }), h('svg', { viewBox: '0 0 24 24' }, h('path', { d: p })))));
    champs = [v.nom, v.texte, v.nomEn, v.texteEn, choix]; lireChamps = () => ({ nom: v.nom.querySelector('input').value, texte: v.texte.querySelector('textarea').value, en: { nom: v.nomEn.querySelector('input').value, texte: v.texteEn.querySelector('textarea').value }, icone: (choix.querySelector('input:checked') as HTMLInputElement)?.value });
  }
  const visible = h('input', { type: 'checkbox', checked: d.visible }), err = h('p', { class: 'erreur', role: 'alert', hidden: true }), envoyer = h('button', { type: 'submit', class: 'btn' }, 'Enregistrer');
  let touche = false; const enAvant = d.en?.texte || ''; let slugCree = '', fini = false;
  const quitter = async () => { if (!touche || await confirmer('Quitter sans enregistrer ?', 'Les changements de cette fiche seront perdus.', 'Quitter')) { touche = false; f.close(); } };
  const f = h('dialog', { class: 'fiche-admin', oncancel: (ev: Event) => { ev.preventDefault(); quitter(); } }, h('form', { novalidate: true, oninput: () => { touche = true; }, onsubmit: async (ev: SubmitEvent) => {
    ev.preventDefault(); err.hidden = true; envoyer.disabled = true; envoyer.textContent = 'Enregistrement…';
    try {
      const donnees = lireChamps(), oubli = !neuf && enAvant && donnees.en.texte.trim() === enAvant && donnees.texte.trim() !== d.texte;
      if (oubli && !(await confirmer('Le texte anglais est resté le même', 'Tu as changé le texte français, mais pas sa version anglaise. Les deux risquent de ne plus dire la même chose.', 'Enregistrer quand même'))) return;
      const r = await api('enregistrer', { genre, slug: e?.slug || slugCree, donnees }); slugCree = r.slug; // un nouvel essai ne crée pas de doublon
      if (photo) await photo.envoyer(`${PREFIXE[genre]}-${r.slug}`);
      if (visible.checked !== d.visible) await api('visible', { genre, slug: r.slug, visible: visible.checked });
      fini = true; f.close(); await apresChangement('Enregistré. Appuie sur Publier pour le mettre sur le site.');
    } catch (x) { err.textContent = (x as Error).message; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); } finally { envoyer.disabled = false; envoyer.textContent = 'Enregistrer'; }
  } }, h('div', { class: 'fiche-haut' }, h('h2', {}, neuf ? TITRES[genre][1] : e.nom), h('button', { type: 'button', class: 'croix', 'aria-label': 'Fermer', onclick: quitter }, '×')),
    h('div', { class: 'fiche-milieu' }, photo?.element, h('div', { class: 'champs' }, champs, h('label', { class: 'case large' }, visible, 'Visible sur le site'))), h('div', { class: 'fiche-bas' }, err, h('div', { class: 'boutons' }, envoyer, !neuf && h('button', { type: 'button', class: 'btn clair danger', onclick: async () => { if (await confirmer(`Supprimer ${e.nom} ?`, 'La fiche et la photo seront effacées pour de bon. Pour la retirer seulement du site, décoche plutôt « Visible sur le site ».', 'Supprimer')) essayer(async () => { await api('supprimer', { genre, slug: e.slug }); touche = false; f.close(); await apresChangement('Supprimé. Publie pour mettre le site à jour.'); }); } }, 'Supprimer')))));
  f.addEventListener('close', () => { f.remove(); if (slugCree && !fini) recharger(); }); document.body.append(f); f.showModal();
}

/* Photo : recadrage dans le navigateur, puis envoi d'une image légère */
function choixPhoto(nom: string, ratio: number, large = 1000) {
  let img: ImageBitmap | null = null, x = .5, y = .3, zoom = 1, retirer = false;
  const toile = h('canvas', { width: large, height: Math.round(large / ratio) }), actuelle = nom && urlPhoto(nom), vue = h('div', { class: 'cadre-photo', style: `aspect-ratio:${ratio}` }, actuelle ? h('img', { src: actuelle, alt: 'Photo actuelle' }) : h('span', {}, 'Pas de photo'));
  const dessiner = () => { if (!img) return; const c = toile.getContext('2d')!, W = toile.width, H = toile.height, k = Math.max(W / img.width, H / img.height) * zoom, w = img.width * k, ht = img.height * k; c.fillStyle = '#EEF1F8'; c.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'high'; c.drawImage(img, (W - w) * x, (H - ht) * y, w, ht); };
  const curseur = (n: string, v: number, min: number, max: number, f: (v: number) => void) => h('label', {}, h('span', {}, n), h('input', { type: 'range', min, max, step: .01, value: v, oninput: (e: Event) => { f(Number((e.target as HTMLInputElement).value)); dessiner(); } }));
  const reglage = h('div', { class: 'cadrage', hidden: true }, curseur('Haut / bas', y, 0, 1, (v) => { y = v; }), curseur('Gauche / droite', x, 0, 1, (v) => { x = v; }), curseur('Zoom', 1, 1, 3, (v) => { zoom = v; }));
  const fichier = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', class: 'cache', onchange: async () => { const f = fichier.files?.[0]; if (!f) return; try { img = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { return dire('Photo illisible. Choisis un fichier JPG, PNG ou WebP.', true); } retirer = false; vue.replaceChildren(toile); reglage.hidden = false; dessiner(); } });
  const element = h('div', { class: 'photo' }, vue, reglage, h('label', { class: 'btn clair' }, fichier, actuelle ? 'Changer la photo' : 'Choisir une photo'), actuelle && h('button', { type: 'button', class: 'lien-danger', onclick: () => { retirer = true; img = null; reglage.hidden = true; vue.replaceChildren(h('span', {}, 'Photo retirée à l\'enregistrement')); } }, 'Retirer la photo'));
  return { element, change: () => !!img || retirer, async envoyer(cible: string) {
    if (retirer) return void await api('supprimer-photo', { nom: cible }); if (!img) return;
    let b: Blob | null = null; for (const [t, q] of [['image/webp', .85], ['image/jpeg', .85], ['image/jpeg', .7]] as const) { b = await new Promise((r) => toile.toBlob(r, t, q)); if (b && b.type === t && b.size < 1_900_000) break; }
    if (!b) throw new Error('La photo n\'a pas pu être préparée.'); await api(`envoyer-photo&nom=${cible}`, undefined, b);
  } };
}

/* Messages */
async function vueMessages() {
  zone.replaceChildren(h('div', { class: 'tete' }, h('h2', {}, 'Messages')), h('p', { class: 'aide' }, D.email ? 'Chaque message arrive aussi par e-mail.' : 'Les messages du formulaire arrivent ici. L\'envoi par e-mail n\'est pas encore branché : pense à regarder cette page.'), h('p', { class: 'attente' }, 'Chargement…'));
  essayer(async () => {
    const { messages } = await api('messages', {}); if (onglet !== 'messages') return; zone.lastElementChild!.remove();
    if (!messages.length) return void zone.append(h('p', { class: 'vide' }, 'Aucun message pour le moment.'));
    zone.append(h('div', { class: 'messages' }, messages.map((m: any) => h('details', { class: m.etat }, h('summary', {}, h('strong', {}, m.donnees.nom), h('span', {}, m.donnees.champs[0]?.[1]), h('time', {}, quand(m.quand)), m.etat === 'nouveau' && h('em', {}, 'Nouveau')),
      h('dl', {}, m.donnees.champs.slice(2).map(([k, v]: any) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))), h('p', { class: 'message' }, m.donnees.message),
      h('div', { class: 'boutons' }, h('a', { class: 'btn', href: `mailto:${m.donnees.email}?subject=${encodeURIComponent('Votre message à GoalVia Agency')}` }, 'Répondre'), h('button', { type: 'button', class: 'btn clair', onclick: () => essayer(async () => { await api('message', { id: m.id, etat: m.etat === 'nouveau' ? 'traite' : 'nouveau' }); await recharger(); }) }, m.etat === 'nouveau' ? 'Marquer comme traité' : 'Remettre en nouveau'),
        h('button', { type: 'button', class: 'btn clair danger', onclick: async () => { if (await confirmer('Supprimer ce message ?', 'Il sera effacé pour de bon.', 'Supprimer')) essayer(async () => { await api('supprimer-message', { id: m.id }); await recharger(); }); } }, 'Supprimer'))))));
  });
}

/* Réglages */
function vueReglages() {
  const { site: s, legal: l } = D.reglages, S: Record<string, any> = {}, L: Record<string, any> = {};
  const c = (g: Record<string, any>, k: string, nom: string, v: any, a: any = {}, aide = '') => (g[k] = saisie(nom, v, a, aide));
  const hero = choixPhoto('hero', 16 / 9, 1920), ouvert = h('input', { type: 'checkbox', checked: !!s.ouvert }), err = h('p', { class: 'erreur', role: 'alert', hidden: true });
  const bloc = (t: string, ...e: Enfant[]) => h('section', { class: 'bloc' }, h('h3', {}, t), e);
  zone.replaceChildren(h('div', { class: 'tete' }, h('h2', {}, 'Réglages')), h('form', { novalidate: true, onsubmit: async (e: SubmitEvent) => {
    e.preventDefault(); err.hidden = true; const v = (g: Record<string, any>) => Object.fromEntries(Object.entries(g).map(([k, x]) => [k, x.querySelector('input,textarea').value]));
    try { await api('reglages', { site: { ...v(S), ouvert: ouvert.checked }, legal: v(L) }); await hero.envoyer('hero'); await apresChangement('Réglages enregistrés. Appuie sur Publier pour les mettre sur le site.'); } catch (x) { err.textContent = (x as Error).message; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); }
  } },
    bloc('Coordonnées', h('div', { class: 'champs' }, c(S, 'telephone', 'Téléphone', s.telephone), c(S, 'email', 'E-mail affiché', s.email, { type: 'email' }), c(S, 'agent', 'Agent FIFA', s.agent), c(S, 'licence', 'Numéro de licence', s.licence))),
    bloc('Réseaux', h('p', { class: 'aide' }, 'L\'icône apparaît sur le site dès que le lien est rempli.'), h('div', { class: 'champs' }, c(S, 'instagram', 'Instagram', s.instagram, { type: 'url', placeholder: 'https://www.instagram.com/…' }), c(S, 'facebook', 'Facebook', s.facebook, { type: 'url', placeholder: 'https://www.facebook.com/…' }), c(S, 'youtube', 'YouTube', s.youtube, { type: 'url' }), c(S, 'transfermarkt', 'Transfermarkt', s.transfermarkt, { type: 'url' }))),
    bloc('Mentions légales', h('p', { class: 'aide' }, 'La loi les impose sur un site public. Remplis-les dès que tu les as.'), h('div', { class: 'champs' }, c(L, 'editeur', D.requis.editeur, l.editeur, {}, 'Raison sociale ou nom'), c(L, 'statut', D.requis.statut, l.statut), c(L, 'immatriculation', D.requis.immatriculation, l.immatriculation, {}, 'SIREN ou RCS'), c(L, 'adresse', D.requis.adresse, l.adresse), c(L, 'directeur', 'Directeur de la publication', l.directeur), c(L, 'hebergeurTelephone', D.requis.hebergeurTelephone, l.hebergeurTelephone), c(L, 'creditsPhoto', 'Crédits photo', l.creditsPhoto))),
    bloc('Grande photo de l\'accueil', h('p', { class: 'aide' }, 'Facultative. Elle apparaît derrière la carte, en bleu.'), hero.element),
    bloc('Ouverture', h('label', { class: 'case' }, ouvert, 'Autoriser Google à afficher le site'), h('p', { class: 'aide' }, 'À cocher après l\'accord de Mehdi.')), err, h('button', { type: 'submit', class: 'btn' }, 'Enregistrer les réglages')),
    h('section', { class: 'bloc', id: 'crochet' }, h('h3', {}, 'Bouton Publier'), h('p', { class: 'aide' }, D.publication ? 'Branché à Vercel. Colle un nouveau lien seulement s\'il a changé.' : 'Colle ici le lien de publication (Deploy Hook) créé dans Vercel. Il ne sera plus jamais affiché.'),
      h('form', { class: 'enligne', onsubmit: (e: SubmitEvent) => { e.preventDefault(); const i = (e.target as HTMLFormElement).querySelector('input')!; essayer(async () => { await api('crochet', { lien: i.value }); await apresChangement('Bouton Publier branché.'); }); } }, h('input', { type: 'password', required: true, autocomplete: 'off', placeholder: 'https://api.vercel.com/v1/integrations/deploy/…', 'aria-label': 'Lien de publication Vercel' }), h('button', { type: 'submit', class: 'btn' }, 'Brancher'))));
}

/* Accès */
function vueAcces() {
  const nom = h('input', { required: true, maxlength: 80, placeholder: 'Mehdi Hebbar', 'aria-label': 'Nom de la personne' }), sortie = h('div', {}), jr = h('ul', { class: 'journal' });
  const montrer = (j: string, texte: string) => { const u = `${location.origin}/admin#invitation=${j}`; sortie.replaceChildren(h('div', { class: 'lien-cree' }, h('p', {}, texte), h('input', { readonly: true, value: u, 'aria-label': 'Lien à envoyer', onfocus: (e: Event) => (e.target as HTMLInputElement).select() }), h('button', { type: 'button', class: 'btn', onclick: () => copier(u) }, 'Copier le lien'))); sortie.scrollIntoView({ block: 'nearest' }); };
  zone.replaceChildren(h('div', { class: 'tete' }, h('h2', {}, 'Accès')),
    h('section', { class: 'bloc' }, h('h3', {}, 'Qui peut entrer'), h('ul', { class: 'comptes' }, D.comptes.map((c: any) => h('li', {}, h('span', {}, h('strong', {}, c.nom, c.id === D.moi.id && ' (toi)', c.protege && h('em', {}, 'Superadmin')), h('small', {}, `${c.email} · ${c.vu ? `dernière connexion ${quand(c.vu)}` : 'jamais connecté'}`)), D.moi.protege && !c.protege && h('div', { class: 'boutons' }, h('button', { type: 'button', class: 'btn clair', onclick: () => essayer(async () => { const r = await api('inviter', { compte: c.id }); montrer(r.jeton, `Lien de nouveau mot de passe pour ${c.nom}. Il sert une seule fois, pendant 7 jours.`); }) }, 'Nouveau mot de passe'), h('button', { type: 'button', class: 'btn clair danger', onclick: async () => { if (await confirmer(`Retirer l'accès de ${c.nom} ?`, 'Cette personne sera déconnectée tout de suite.', 'Retirer')) essayer(async () => { await api('supprimer-compte', { id: c.id }); await apresChangement('Accès retiré.'); }); } }, 'Retirer')))))),
    D.moi.protege && h('section', { class: 'bloc' }, h('h3', {}, 'Inviter quelqu\'un'), h('p', { class: 'aide' }, 'La personne pourra modifier le site et voir les statistiques, mais pas gérer les accès. Envoie-lui le lien toi-même : il sert une seule fois.'), h('form', { class: 'enligne', onsubmit: (e: SubmitEvent) => { e.preventDefault(); essayer(async () => { const r = await api('inviter', { nom: nom.value }); montrer(r.jeton, `Lien pour ${nom.value}. Il sert une seule fois, pendant 7 jours.`); }); } }, nom, h('button', { type: 'submit', class: 'btn' }, 'Créer le lien')), sortie) || '',
    h('section', { class: 'bloc' }, h('h3', {}, 'Changer mon mot de passe'), h('form', { class: 'champs', onsubmit: (e: SubmitEvent) => { e.preventDefault(); const f = e.target as HTMLFormElement; essayer(async () => { await api('mot-de-passe', Object.fromEntries(new FormData(f))); f.reset(); dire('Mot de passe changé. Tes autres appareils sont déconnectés.'); }); } }, h('input', { type: 'text', autocomplete: 'username', value: D.moi.email, hidden: true }), champ('Mot de passe actuel', { name: 'actuel', type: 'password', required: true, autocomplete: 'current-password' }), champ('Nouveau mot de passe', { name: 'nouveau', type: 'password', required: true, minlength: 10, autocomplete: 'new-password' }, '10 caractères au minimum'), h('div', { class: 'large' }, h('button', { type: 'submit', class: 'btn' }, 'Changer')))),
    h('section', { class: 'bloc' }, h('h3', {}, 'Dernières actions'), jr));
  essayer(async () => { const { journal } = await api('journal', {}); jr.replaceChildren(...(journal.length ? journal.map((x: any) => h('li', {}, h('time', {}, quand(x.quand)), h('span', {}, h('strong', {}, x.qui), ` ${x.quoi}`))) : [h('li', {}, 'Rien pour le moment.')])); });
}

/* Statistiques */
let periode = 30, seul = '';
const regions = new Intl.DisplayNames('fr', { type: 'region' }), langues = new Intl.DisplayNames('fr', { type: 'language' });
const nomPays = (c: string) => { try { return regions.of(c) || c; } catch { return c; } };
const nomSource = (s: string) => (s.startsWith('lien:') ? `Lien : ${D.liens.find((l: any) => `lien:${l.code}` === s)?.nom || 'supprimé'}` : s);
const nomJoueur = (s: string) => D.joueurs.find((j: any) => j.slug === s)?.nom || s;
const PAGES: Record<string, string> = { '/': 'Accueil', '/agence': 'L\'agence', '/services': 'Services', '/joueurs': 'Nos joueurs', '/selection': 'Ma sélection', '/equipe': 'Équipe', '/contact': 'Contact', '/mentions-legales': 'Mentions légales', '/confidentialite': 'Confidentialité' };
const PAGES_EN: Record<string, string> = { '/en': '/', '/en/agency': '/agence', '/en/services': '/services', '/en/players': '/joueurs', '/en/selection': '/selection', '/en/team': '/equipe', '/en/contact': '/contact', '/en/legal-notice': '/mentions-legales', '/en/privacy': '/confidentialite' };
const nomPage = (p: string): string => PAGES_EN[p] ? `${PAGES[PAGES_EN[p]]} (anglais)` : p.startsWith('/en/players/') ? `${nomJoueur(p.slice(12))} (anglais)` : PAGES[p] || (p.startsWith('/joueurs/') ? nomJoueur(p.slice(9)) : p);
const ACTIONS: Record<string, string> = { page: 'a ouvert', fiche: 'a ouvert la fiche de', transfermarkt: 'est allé sur le Transfermarkt de', video: 'a lancé une vidéo de', selection: 'a mis en sélection', dossier: 'veut le dossier de', partage: 'a partagé', telephone: 'a touché le numéro de téléphone', email: 'a touché l\'adresse e-mail', contact: 'a envoyé un message' };
async function vueStats() {
  const corps = h('div', { class: 'stats' }, h('p', { class: 'attente' }, 'Chargement…'));
  const choix = h('select', { 'aria-label': 'Joueur', onchange: () => { seul = choix.value; vueStats(); } }, h('option', { value: '' }, 'Tout le site'), D.joueurs.map((j: any) => h('option', { value: j.slug, selected: j.slug === seul }, j.nom)));
  zone.replaceChildren(h('div', { class: 'tete' }, h('h2', {}, 'Statistiques'), h('div', { class: 'filtres' }, h('div', { class: 'periodes', role: 'group', 'aria-label': 'Période' }, ([[1, 'Aujourd\'hui'], [7, '7 jours'], [30, '30 jours'], [90, '3 mois'], [365, '1 an']] as [number, string][]).map(([n, t]) => h('button', { type: 'button', 'aria-pressed': String(n === periode), onclick: () => { periode = n; vueStats(); } }, t))), choix)), corps);
  essayer(async () => {
    const p = periode, j = seul, s = await api('stats', { jours: p, joueur: j }); if (onglet !== 'stats' || p !== periode || j !== seul) return;
    const evolution = (n: number, a: number) => (!a ? (n ? 'Rien sur la période précédente' : ' ') : n === a ? 'Stable' : `${n > a ? '+' : '−'}${nb(Math.abs(Math.round((n - a) / a * 100)))} % par rapport à avant`);
    const tuile = (nom: string, n: number, a: number) => h('div', { class: 'tuile' }, h('span', {}, nom), h('strong', {}, nb(n)), h('small', {}, evolution(n, a)));
    const barres = (titre: string, lignes: any[], nommer: (x: any) => string, val: (x: any) => number, unite: [string, string] = ['visiteur', 'visiteurs']) => { const max = Math.max(1, ...lignes.map(val)); return h('section', { class: 'bloc' }, h('h3', {}, titre), lignes.length ? h('ul', { class: 'barres' }, lignes.map((x) => h('li', { title: pluriel(val(x), ...unite) }, h('span', {}, nommer(x)), h('b', {}, nb(val(x))), h('i', { style: `width:${Math.max(1.5, val(x) / max * 100)}%` })))) : h('p', { class: 'aide' }, 'Pas encore de visite.')); };
    const v = (x: any) => x.visiteurs, tableau = [...s.joueurs]; if (!j) for (const x of D.joueurs) if (x.visible && !tableau.some((t) => t.slug === x.slug)) tableau.push({ slug: x.slug, vues: 0, visiteurs: 0, transfermarkt: 0, videos: 0, selections: 0, dossiers: 0, partages: 0 });
    const cols: [string, string][] = [['vues', 'Vues'], ['visiteurs', 'Visiteurs'], ['transfermarkt', 'Transfermarkt'], ['videos', 'Vidéos'], ['selections', 'Sélections'], ['dossiers', 'Dossiers'], ['partages', 'Partages']];
    corps.replaceChildren(
      h('div', { class: 'tuiles' }, tuile('Visiteurs', s.total.visiteurs, s.avant.visiteurs), tuile(j ? 'Vues de la fiche' : 'Pages vues', j ? s.total.fiches : s.total.pages, j ? s.avant.fiches : s.avant.pages), !j && tuile('Fiches joueurs ouvertes', s.total.fiches, s.avant.fiches), tuile(j ? 'Demandes de dossier' : 'Actions de contact', s.total.contacts, s.avant.contacts)),
      p > 1 && h('section', { class: 'bloc' }, h('h3', {}, 'Visiteurs par jour'), courbe(s.parJour, s.jours, s.aujourdhui)),
      h('section', { class: 'bloc' }, h('div', { class: 'tete' }, h('h3', {}, j ? 'Intérêt pour ce joueur' : 'Profils les plus vus'), !j && h('button', { type: 'button', class: 'btn clair', onclick: () => exporter(tableau, cols) }, 'Télécharger (Excel)')), h('div', { class: 'defile' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Joueur'), cols.map(([, n]) => h('th', { scope: 'col' }, n)))), h('tbody', {}, tableau.map((x) => h('tr', {}, h('th', { scope: 'row' }, h('button', { type: 'button', onclick: () => { seul = j ? '' : x.slug; vueStats(); scrollTo(0, 0); } }, nomJoueur(x.slug))), cols.map(([k]) => h('td', { class: x[k] ? null : 'zero' }, nb(x[k])))))))), !j && h('p', { class: 'aide' }, 'Touche un nom pour voir d\'où viennent les visiteurs de ce joueur.')),
      h('div', { class: 'deux' }, barres('D\'où viennent les visiteurs', s.sources, (x) => nomSource(x.nom), v), barres('Pays', s.pays, (x) => nomPays(x.nom), v), barres('Villes (estimation)', s.villes, (x) => `${x.nom}${x.pays ? `, ${nomPays(x.pays)}` : ''}`, v), !j && barres('Pages les plus vues', s.pages, (x) => nomPage(x.nom), (x) => x.pages, ['vue', 'vues']), barres('Appareils', s.appareils, (x) => x.nom, v), barres('Langues', s.langues, (x) => { try { return langues.of(x.nom) || x.nom; } catch { return x.nom; } }, v)),
      !j && blocLiens(),
      h('section', { class: 'bloc' }, h('h3', {}, 'En direct'), s.direct.length ? h('ul', { class: 'journal' }, s.direct.map((x: any) => h('li', {}, h('time', {}, quand(x.quand)), h('span', {}, h('strong', {}, [x.ville, x.pays && nomPays(x.pays)].filter(Boolean).join(', ') || 'Lieu inconnu'), ` ${ACTIONS[x.type]} ${['telephone', 'email', 'contact'].includes(x.type) ? '' : x.joueur ? nomJoueur(x.joueur) : nomPage(x.page)}`, h('small', {}, `${nomSource(x.source)} · ${x.appareil}`))))) : h('p', { class: 'aide' }, 'Pas encore de visite.')),
      h('p', { class: 'aide' }, 'Un visiteur est compté une fois par jour. S\'il revient le lendemain, il compte de nouveau. Le pays et la ville sont estimés à partir de sa connexion : un VPN les fausse. Tes propres visites ne sont pas comptées sur les appareils connectés à l\'admin.'));
  });
}
function courbe(donnees: any[], jours: number, fin: string) {
  const par = new Map(donnees.map((d) => [d.jour, d])), f = new Date(`${fin}T12:00:00Z`), pas = jours > 100 ? 7 : 1, serie: { debut: Date; n: number; pages: number }[] = [];
  for (let i = jours - 1; i >= 0; i--) { const d = new Date(f); d.setUTCDate(d.getUTCDate() - i); const x = par.get(d.toISOString().slice(0, 10)); if (!serie.length || (jours - 1 - i) % pas === 0) serie.push({ debut: d, n: 0, pages: 0 }); const s = serie.at(-1)!; s.n += x?.visiteurs || 0; s.pages += x?.pages || 0; }
  const W = 720, H = 200, B = 24, G = 34, max = Math.max(4, ...serie.map((s) => s.n)), l = (W - G) / serie.length, haut = (n: number) => (H - B - 10) * n / max, jour = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }), info = h('p', { class: 'info', 'aria-live': 'polite' }, pas > 1 ? 'Une barre par semaine. Touche une barre pour le détail.' : 'Touche une barre pour le détail.');
  const reperes = [0, Math.round(max / 2), max], etiq = Math.max(1, Math.ceil(serie.length / 6));
  return h('div', { class: 'courbe' }, h('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Visiteurs ${pas > 1 ? 'par semaine' : 'par jour'}, maximum ${max}` }, reperes.map((r) => [h('line', { x1: G, x2: W, y1: H - B - haut(r), y2: H - B - haut(r) }), h('text', { x: G - 6, y: H - B - haut(r) + 4, 'text-anchor': 'end' }, r)]),
    serie.map((s, i) => h('g', { onpointerenter: () => { info.textContent = `${pas > 1 ? 'Semaine du ' : ''}${jour(s.debut)} : ${pluriel(s.n, 'visiteur', 'visiteurs')}, ${pluriel(s.pages, 'page vue', 'pages vues')}`; } }, h('rect', { class: 'zone-barre', x: G + i * l, y: 0, width: l, height: H - B }), s.n > 0 && h('rect', { class: 'barre', x: G + i * l + Math.min(2, l * .15), y: H - B - haut(s.n), width: Math.max(1, Math.min(l * .7, 40)), height: haut(s.n), rx: Math.min(3, l / 5) }), i % etiq === 0 && h('text', { x: G + i * l, y: H - 6 }, jour(s.debut))))), info);
}
function blocLiens() {
  const nom = h('input', { required: true, maxlength: 60, placeholder: 'Exemple : FC Metz, bio Instagram', 'aria-label': 'Nom du lien' }), cible = h('select', { 'aria-label': 'Page à ouvrir' }, h('option', { value: '/' }, 'Accueil'), h('option', { value: '/joueurs' }, 'Nos joueurs'), D.joueurs.filter((j: any) => j.visible).map((j: any) => h('option', { value: `/joueurs/${j.slug}` }, j.nom)));
  const u = (l: any) => `${location.origin}${l.cible === '/' ? '/' : l.cible}?de=${l.code}`;
  return h('section', { class: 'bloc' }, h('h3', {}, 'Liens suivis'), h('p', { class: 'aide' }, 'Crée un lien par club ou par réseau. Tu verras s\'il a été ouvert, et ce qui a été regardé. Donne-lui le nom d\'un club ou d\'un réseau, pas celui d\'une personne.'),
    h('form', { class: 'enligne', onsubmit: (e: SubmitEvent) => { e.preventDefault(); essayer(async () => { const n = nom.value, r = await api('lien', { nom: n, cible: cible.value }); await copier(u({ cible: cible.value, code: r.code }), 'Lien créé et copié'); await recharger(); }); } }, nom, cible, h('button', { type: 'submit', class: 'btn' }, 'Créer')),
    D.liens.length > 0 && h('ul', { class: 'comptes' }, D.liens.map((l: any) => h('li', {}, h('span', {}, h('strong', {}, l.nom), h('small', {}, `${nomPage(l.cible)} · ${l.pages ? `${pluriel(l.visiteurs, 'visiteur', 'visiteurs')}, ${pluriel(l.pages, 'page vue', 'pages vues')}, dernière visite ${quand(l.dernier)}` : 'pas encore ouvert'}`)), h('div', { class: 'boutons' }, h('button', { type: 'button', class: 'btn clair', onclick: () => copier(u(l)) }, 'Copier'), h('button', { type: 'button', class: 'btn clair danger', onclick: async () => { if (await confirmer(`Supprimer le lien ${l.nom} ?`, 'L\'adresse marchera encore, mais ses nouvelles visites ne seront plus reconnues.', 'Supprimer')) essayer(async () => { await api('supprimer-lien', { code: l.code }); await recharger(); }); } }, 'Supprimer'))))));
}
function exporter(l: any[], cols: [string, string][]) {
  const c = (v: any) => `"${String(v).replace(/^([=+\-@])/, '\'$1').replace(/"/g, '""')}"`, csv = '\ufeff' + [['Joueur', ...cols.map(([, n]) => n)], ...l.map((x) => [nomJoueur(x.slug), ...cols.map(([k]) => x[k])])].map((r) => r.map(c).join(';')).join('\r\n');
  const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: `goalvia-statistiques-${periode}-jours.csv` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const invitation = new URLSearchParams(location.hash.slice(1)).get('invitation');
if (invitation) inscription(invitation); else demarrer().catch((e) => { connexion(); dire(e.message, true); });
