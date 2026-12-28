import contenu from './contenu.json';
// Coordonnées, réseaux et mentions légales : se modifient dans l'espace admin, onglet Réglages.
// À remplacer par https://www.goalviaagency.com le jour où le domaine est acheté et branché.
export const site = { url: 'https://goalvia-agency.vercel.app', ...contenu.reglages.site };
export const legal = contenu.reglages.legal;
/** Adresse Vercel, toujours joignable : l'application s'en sert pour ses données, son formulaire et ses mesures. */
export const serveur = 'https://goalvia-agency.vercel.app';

export const menu = [
  { nom: 'Accueil', lien: '/' },
  { nom: "L'agence", lien: '/agence' },
  { nom: 'Nos services', lien: '/services' },
  {
    nom: 'Nos joueurs',
    lien: '/joueurs',
    sous: [
      { nom: 'Gardien', lien: '/joueurs?poste=gardien' },
      { nom: 'Défenseurs', lien: '/joueurs?poste=defenseurs' },
      { nom: 'Milieux', lien: '/joueurs?poste=milieux' },
      { nom: 'Attaquants', lien: '/joueurs?poste=attaquants' },
    ],
  },
  { nom: 'Notre équipe', lien: '/equipe' },
  { nom: 'Nous contacter', lien: '/contact' },
];

/** Espaces insécables de la typographie française. */
export const fr = (s: string) => s.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
