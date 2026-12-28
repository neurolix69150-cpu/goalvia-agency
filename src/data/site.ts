export const site = {
  nom: 'GoalVia Agency',
  url: 'https://www.goalviaagency.com',
  email: 'info@goalviaagency.com',
  telephone: '+33 6 28 04 43 28',
  telephoneLien: 'tel:+33628044328',
  agent: 'Mehdi Hebbar',
  licence: '202408-8121',
  transfermarkt: 'https://www.transfermarkt.fr/goalvia-agency/beraterfirma/berater/16224',
  youtube: 'https://www.youtube.com/@goalvia_agency',
  // Coller l'adresse du compte ici une fois créé : l'icône apparaît toute seule.
  instagram: '',
  facebook: '',

  // Passer à true seulement après l'accord de Mehdi. Tant que c'est false,
  // Google ne référence pas le site. La mise en ligne est refusée si les
  // informations légales ci-dessous sont incomplètes.
  ouvert: false,
};

// À compléter avec Mehdi avant l'ouverture au public.
export const legal = {
  editeur: '', // nom ou raison sociale
  statut: '', // forme juridique
  immatriculation: '', // SIREN / RCS
  adresse: '', // adresse officielle à publier
  directeur: 'Mehdi Hebbar',
  hebergeur: 'Vercel Inc.',
  hebergeurAdresse: '440 N Barranca Ave #4133, Covina, CA 91723, États-Unis',
  hebergeurTelephone: '',
  hebergeurContact: 'https://vercel.com',
  creditsPhoto: '',
};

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
