import { Capacitor } from '@capacitor/core';
const APP = import.meta.env.PUBLIC_APP === '1';
const natif = APP && Capacitor.isNativePlatform();
/** Adresse toujours joignable, utilisée par l'application. */
const SITE = 'https://goalvia-agency.vercel.app';
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const url = new URL(location.href);
/** Dans l'app, les pages sont des fichiers .html embarqués. */
const APERCU = import.meta.env.PUBLIC_APERCU === '1';
const EN = document.documentElement.lang === 'en', dit = (fr: string, en: string) => (EN ? en : fr);
const page = (chemin: string) => (APERCU ? `.${chemin}.html` : APP ? `${chemin}.html` : chemin);

const annonce = $('[data-annonce]')!;
let minuteur = 0;
function dire(t: string) { annonce.textContent = t; annonce.classList.add('vu'); clearTimeout(minuteur); minuteur = window.setTimeout(() => annonce.classList.remove('vu'), 2600); }
async function vibrer() { if (!natif) return; const { Haptics, ImpactStyle } = await import('@capacitor/haptics'); Haptics.impact({ style: ImpactStyle.Light }); }

/* Mesure d'audience : sans cookie ni identifiant sur l'appareil. Coupée pour l'équipe connectée à l'admin et pour qui le demande. */
const lire = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const origineVisite: Record<string, string> = { r: document.referrer, u: url.searchParams.get('utm_source') || '', de: url.searchParams.get('de') || '' };
function mesurer(t: string, j = '') {
  if (APERCU || lire('goalvia-interne') || lire('goalvia-sans-mesure')) return;
  const corps = JSON.stringify({ t, j, p: location.pathname, ...origineVisite });
  try { if (!navigator.sendBeacon?.(`${APP ? SITE : ''}/api/mesure`, corps)) throw 0; } catch { fetch(`${APP ? SITE : ''}/api/mesure`, { method: 'POST', body: corps, keepalive: true }).catch(() => { /* hors connexion */ }); }
}
mesurer('page', $('.page-fiche [data-slug]')?.dataset.slug);
if (origineVisite.de) { url.searchParams.delete('de'); history.replaceState(null, '', url); }
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]'); if (!a) return;
  const h = a.getAttribute('href')!, j = a.closest<HTMLElement>('[data-slug]')?.dataset.slug;
  if (h.startsWith('tel:')) mesurer('telephone'); else if (h.startsWith('mailto:')) mesurer('email');
  else if (j && h.includes('transfermarkt')) mesurer('transfermarkt', j); else if (j && h.includes('youtube')) mesurer('video', j);
  else if (h.includes('/contact') && h.includes('joueurs=')) new URL(a.href).searchParams.get('joueurs')!.split(',').filter(Boolean).slice(0, 30).forEach((s) => mesurer('dossier', s));
});
const refus = $<HTMLInputElement>('[data-sans-mesure]');
if (refus) { refus.checked = !!lire('goalvia-sans-mesure'); refus.addEventListener('change', () => { try { refus.checked ? localStorage.setItem('goalvia-sans-mesure', '1') : localStorage.removeItem('goalvia-sans-mesure'); dire(dit('Choix enregistré', 'Choice saved')); } catch { dire(dit('Votre navigateur bloque l\'enregistrement de ce choix.', 'Your browser is blocking this choice from being saved.')); } }); }

/* Langue : l'anglais est proposé aux navigateurs qui ne sont pas en français, une seule fois. */
const retenirLangue = (l: string) => { try { localStorage.setItem('goalvia-langue', l); } catch { /* stockage indisponible */ } };
const proposer = $('[data-proposer]');
if (proposer && !lire('goalvia-langue') && !navigator.languages.some((l) => l.toLowerCase().startsWith('fr'))) proposer.hidden = false;
$('[data-refuser]')?.addEventListener('click', () => { retenirLangue('fr'); proposer!.hidden = true; });
$$<HTMLAnchorElement>('[data-langue]').forEach((a) => a.addEventListener('click', () => { retenirLangue(a.dataset.langue!); if (a.classList.contains('langue')) a.search = location.search; }));

/* Menu */
const menu = $<HTMLDialogElement>('[data-menu]')!;
$('[data-ouvrir-menu]')?.addEventListener('click', () => menu.showModal());
$('[data-fermer-menu]')?.addEventListener('click', () => menu.close());
menu.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) menu.close(); });

/* Ma sélection, enregistrée sur l'appareil */
const CLE = 'goalvia-selection';
let selection: string[] = [];
try { selection = JSON.parse(localStorage.getItem(CLE) || '[]'); } catch { /* stockage indisponible */ }
const connus = new Set($$('[data-joueur]').map((e) => e.dataset.joueur!));
const recue = url.searchParams.get('j');
const pageSelection = $('[data-page-selection]');
if (recue && pageSelection) { selection = [...new Set([...selection, ...recue.split(',').filter((s) => connus.has(s))])]; garder(); history.replaceState(null, '', url.pathname); }
function garder() { try { localStorage.setItem(CLE, JSON.stringify(selection)); } catch { /* idem */ } }
function afficherSelection() {
  $$('[data-selection]').forEach((b) => { const oui = selection.includes(b.dataset.selection!); b.setAttribute('aria-pressed', String(oui)); if ('texte' in b.dataset) b.textContent = oui ? dit('Retirer de ma sélection', 'Remove from my shortlist') : dit('Ajouter à ma sélection', 'Add to my shortlist'); });
  $$('[data-compte]').forEach((c) => { c.textContent = String(selection.length); c.hidden = !selection.length; });
  if (!pageSelection) return;
  $$('[data-joueur]', pageSelection).forEach((c) => { c.hidden = !selection.includes(c.dataset.joueur!); });
  $('[data-selection-vide]')!.hidden = selection.length > 0;
  $('[data-selection-pleine]')!.hidden = !selection.length;
  $<HTMLAnchorElement>('[data-demander]')!.href = `${page(dit('/contact', '/en/contact'))}?profil=club&joueurs=${selection.join(',')}`;
}
async function partager(titre: string, lien: string) {
  try {
    if (natif) { const { Share } = await import('@capacitor/share'); await Share.share({ title: titre, url: lien }); return; }
    if (navigator.share) { await navigator.share({ title: titre, url: lien }); return; }
    await navigator.clipboard.writeText(lien); dire(dit('Lien copié', 'Link copied'));
  } catch (e) { if ((e as Error).name !== 'AbortError' && !natif) dire(dit('Le partage n\'a pas fonctionné. Copiez l\'adresse de la page.', 'Sharing failed. Copy the page address instead.')); }
}
const base = () => (APP ? SITE : location.origin);

/* Fiches */
const fenetre = $<HTMLDialogElement>('[data-fenetre]');
function ouvrirFiche(slug: string) {
  const modele = $<HTMLTemplateElement>(`template[data-modele="${slug}"]`);
  if (!modele || !fenetre) return false;
  $('[data-contenu]', fenetre)!.replaceChildren(modele.content.cloneNode(true));
  fenetre.setAttribute('aria-labelledby', `nom-${slug}`);
  appliquerClubs(); afficherSelection(); fenetre.showModal(); fenetre.scrollTop = 0; mesurer('fiche', slug);
  return true;
}
fenetre?.addEventListener('close', () => $('[data-contenu]', fenetre)!.replaceChildren());
fenetre?.addEventListener('click', (e) => { if (e.target === fenetre) fenetre.close(); });

document.addEventListener('click', (e) => {
  const c = (s: string) => (e.target as Element).closest<HTMLElement>(s);
  let b: HTMLElement | null;
  if ((b = c('[data-fiche]')) && !(e.ctrlKey || e.metaKey || e.shiftKey)) { if (ouvrirFiche(b.dataset.fiche!)) e.preventDefault(); }
  else if (c('[data-fermer]')) fenetre?.close();
  else if ((b = c('[data-selection]'))) {
    const s = b.dataset.selection!, oui = selection.includes(s);
    selection = oui ? selection.filter((x) => x !== s) : [...selection, s];
    garder(); afficherSelection(); vibrer(); dire(oui ? dit('Retiré de votre sélection', 'Removed from your shortlist') : dit('Ajouté à votre sélection', 'Added to your shortlist')); if (!oui) mesurer('selection', s);
  }
  else if ((b = c('[data-partager]'))) { mesurer('partage', b.dataset.partager); partager(`${b.dataset.nom} | GoalVia Agency`, `${base()}${dit('/joueurs', '/en/players')}/${b.dataset.partager}`); }
  else if (c('[data-partager-selection]')) partager(dit('Sélection de joueurs | GoalVia Agency', 'Player shortlist | GoalVia Agency'), `${base()}${dit('/selection', '/en/selection')}?j=${selection.join(',')}`);
  else if (c('[data-vider]')) { selection = []; garder(); afficherSelection(); dire(dit('Sélection vidée', 'Shortlist cleared')); }
  else if (c('[data-imprimer]')) window.print();
  else if ((b = c('[role="tab"]'))) onglet(b);
  else if ((b = c('[data-video]'))) {
    const i = document.createElement('iframe');
    i.src = `https://www.youtube-nocookie.com/embed/${b.dataset.video}?autoplay=1&rel=0`; i.title = b.dataset.titre!;
    i.allow = 'autoplay; encrypted-media; picture-in-picture'; i.allowFullscreen = true; i.referrerPolicy = 'strict-origin-when-cross-origin'; i.className = 'lecteur';
    mesurer('video', b.dataset.de || b.closest<HTMLElement>('[data-slug]')?.dataset.slug);
    b.replaceWith(i); i.focus();
  }
});
function onglet(t: HTMLElement) {
  $$('[role="tab"]', t.parentElement!).forEach((o) => { const oui = o === t; o.setAttribute('aria-selected', String(oui)); o.tabIndex = oui ? 0 : -1; document.getElementById(o.getAttribute('aria-controls')!)!.hidden = !oui; });
}
document.addEventListener('keydown', (e) => {
  const t = (e.target as Element).closest?.<HTMLElement>('[role="tab"]');
  if (!t || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const l = $$('[role="tab"]', t.parentElement!), n = l[(l.indexOf(t) + (e.key === 'ArrowRight' ? 1 : -1) + l.length) % l.length];
  onglet(n); n.focus();
});

/* Filtres de la page Nos joueurs */
const cartes = $('[data-cartes]');
if (cartes) {
  const terrain = $('[data-terrain]')!, libres = $<HTMLInputElement>('[data-libres]')!;
  const permis = $$('[data-poste]').map((b) => b.dataset.poste!);
  let poste = url.searchParams.get('poste') || 'tous', vue = 'cartes';
  if (!permis.includes(poste)) poste = 'tous';
  const maj = () => {
    let n = 0;
    $$('[data-ligne]').forEach((c) => { const ok = (poste === 'tous' || c.dataset.ligne === poste) && (!libres.checked || c.dataset.libre === '1'); c.hidden = !ok; if (ok && c.dataset.joueur) n++; });
    $$('[data-poste]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.poste === poste)));
    $$('[data-vue]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
    cartes.hidden = vue !== 'cartes' || !n; terrain.hidden = vue !== 'terrain' || !n; $('[data-vide]')!.hidden = n > 0;
    $('[data-resultat]')!.textContent = n > 1 ? `${n} ${dit('joueurs', 'players')}` : n ? dit('1 joueur', '1 player') : '';
  };
  $$('[data-poste]').forEach((b) => b.addEventListener('click', () => { poste = b.dataset.poste!; const u = new URL(location.href); poste === 'tous' ? u.searchParams.delete('poste') : u.searchParams.set('poste', poste); history.replaceState(null, '', u); maj(); }));
  $$('[data-vue]').forEach((b) => b.addEventListener('click', () => { vue = b.dataset.vue!; maj(); }));
  libres.addEventListener('change', maj);
  maj();
}

/* Trajectoires de l'accueil */
const trajets = $('[data-trajets]');
if (trajets) {
  const routes = $$<SVGGElement>('[data-route]', trajets), leg = $$('[data-legende]', trajets), pause = $('[data-pause]', trajets)!;
  let i = 0, joue = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const etat = () => { trajets.classList.toggle('arret', !joue); pause.setAttribute('aria-label', joue ? dit("Mettre l'animation en pause", 'Pause the animation') : dit("Relancer l'animation", 'Resume the animation')); };
  pause.addEventListener('click', () => { joue = !joue; etat(); });
  setInterval(() => { if (!joue || document.hidden || leg.some((l) => l.matches(':focus,:hover'))) return; i = (i + 1) % routes.length; routes.forEach((r, n) => r.classList.toggle('actif', n === i)); leg.forEach((l, n) => { l.hidden = n !== i; }); }, 5200);
  etat();
}

/* Formulaire */
const form = $<HTMLFormElement>('[data-contact]');
if (form) {
  const debut = Date.now(), bloc = $<HTMLFieldSetElement>('[data-bloc-joueur]')!, naissance = form.elements.namedItem('naissance') as HTMLInputElement, erreur = $('[data-erreur]')!, mineur = $('[data-mineur]')!;
  const radio = (v: string) => $<HTMLInputElement>(`input[name=profil][value="${CSS.escape(v)}"]`, form);
  const profil = () => new FormData(form).get('profil') as string;
  const voulu = radio(url.searchParams.get('profil') || ''); if (voulu) voulu.checked = true;
  naissance.max = new Date().toISOString().slice(0, 10);
  const noms = JSON.parse($('[data-noms]')!.textContent!) as Record<string, string>;
  const demandes = (url.searchParams.get('joueurs') || '').split(',').filter((s) => Object.hasOwn(noms, s)).map((s) => noms[s]);
  if (demandes.length) { const d = $('[data-dossiers]')!; d.hidden = false; d.textContent = `${dit('Dossiers demandés\u00a0:', 'Files requested:')} ${demandes.join(', ')}`; (form.elements.namedItem('joueurs') as HTMLInputElement).value = demandes.join(', '); (form.elements.namedItem('message') as HTMLTextAreaElement).value = dit(`Bonjour,\n\nJe souhaite recevoir ${demandes.length > 1 ? 'les dossiers' : 'le dossier'} de ${demandes.join(', ')}.\n`, `Hello,\n\nI would like to receive the ${demandes.length > 1 ? 'files' : 'file'} of ${demandes.join(', ')}.\n`); }
  const estMineur = () => { if (!naissance.value) return false; const d = new Date(naissance.value), a = new Date(); a.setFullYear(a.getFullYear() - 18); return d > a; };
  const maj = () => { const p = profil(), j = p === 'joueur' || p === 'parent'; bloc.hidden = !j; bloc.disabled = !j; $('[data-legende-joueur]')!.textContent = p === 'parent' ? dit('Le profil du joueur', "The player's profile") : dit('Votre profil de joueur', 'Your player profile'); mineur.hidden = !(p === 'joueur' && estMineur()); };
  form.addEventListener('change', maj); maj();
  $('[data-passer-parent]')!.addEventListener('click', () => { radio('parent')!.checked = true; maj(); radio('parent')!.focus(); });
  const signaler = (t: string, champ?: HTMLElement) => { erreur.textContent = t; erreur.hidden = false; champ?.focus(); };
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); erreur.hidden = true;
    for (const c of $$<HTMLInputElement>('input,textarea', form)) {
      c.removeAttribute('aria-invalid');
      if (c.disabled || c.closest('[disabled]') || c.checkValidity()) continue;
      c.setAttribute('aria-invalid', 'true');
      const m: Record<string, string> = { nom: 'Indiquez votre nom et votre prénom.', email: 'Indiquez une adresse e-mail valide, par exemple nom@exemple.fr.', message: 'Écrivez votre message.', accord: 'Cochez la case pour nous autoriser à vous répondre.', lien: 'Le lien doit commencer par https://', naissance: 'Vérifiez la date de naissance.' };
      const e: Record<string, string> = { nom: 'Enter your full name.', email: 'Enter a valid email address, for example name@example.com.', message: 'Write your message.', accord: 'Tick the box to allow us to reply.', lien: 'The link must start with https://', naissance: 'Check the date of birth.' };
      return signaler((EN ? e : m)[c.name] || dit('Vérifiez ce champ.', 'Check this field.'), c);
    }
    if (profil() === 'joueur' && estMineur()) { mineur.hidden = false; return signaler(dit('La demande doit être envoyée par un parent ou un représentant légal.', 'The request must be sent by a parent or legal guardian.'), naissance); }
    const bouton = $<HTMLButtonElement>('[type=submit]', form)!; bouton.disabled = true; bouton.textContent = dit('Envoi en cours…', 'Sending…');
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    try {
      const r = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...d, duree: Date.now() - debut }) });
      if (!r.ok) throw new Error();
      form.hidden = true; const m = $('[data-merci]')!; m.hidden = false; m.focus(); vibrer(); mesurer('contact');
    } catch {
      signaler(dit("Le message n'est pas parti. Vérifiez votre connexion et réessayez, ou écrivez-nous directement\u00a0: ", 'Your message was not sent. Check your connection and try again, or write to us directly: '));
      const a = document.createElement('a'); const mail = form.dataset.mail!; a.href = `mailto:${mail}?subject=${encodeURIComponent(dit('Contact depuis le site', 'Contact from the website'))}&body=${encodeURIComponent(d.message)}`; a.textContent = mail; erreur.append(a);
    } finally { bouton.disabled = false; bouton.textContent = dit('Envoyer le message', 'Send message'); }
  });
}

/* Application : clubs à jour et bouton retour Android. Site : lecture hors connexion. */
let clubs: Record<string, { club: string; en?: string; libre: boolean }> = {};
function appliquerClubs() { $$('[data-club]').forEach((e) => { const c = clubs[e.dataset.club!]; if (c) e.textContent = EN ? c.en ?? e.textContent : c.club; }); }
if (APP) {
  try { clubs = JSON.parse(localStorage.getItem('goalvia-clubs') || '{}'); appliquerClubs(); } catch { /* idem */ }
  fetch(`${SITE}/donnees.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { clubs = d.clubs; localStorage.setItem('goalvia-clubs', JSON.stringify(clubs)); appliquerClubs(); }).catch(() => { /* hors connexion : données embarquées */ });
  if (natif) {
    import('@capacitor/app').then(({ App }) => App.addListener('backButton', ({ canGoBack }) => { if (menu.open) menu.close(); else if (fenetre?.open) fenetre.close(); else if (canGoBack) history.back(); else App.exitApp(); }));
    import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: Style.Light }));
    import('@capacitor/splash-screen').then(({ SplashScreen }) => SplashScreen.hide());
  }
} else if (!APERCU && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => { /* aperçu */ });
afficherSelection();
