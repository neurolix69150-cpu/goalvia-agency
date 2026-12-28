export type Ligne = 'gardien' | 'defenseurs' | 'milieux' | 'attaquants';
export interface Joueur {
  slug: string; nom: string; initiales: string; ligne: Ligne; poste: string; nationalite: string;
  /** Club affiché. null = à confirmer par Mehdi, donc jamais affiché. */
  club: string | null;
  libre?: boolean;
  texte: string;
  parcours: string[];
  transfermarkt: string;
  videos?: { id: string; titre: string }[];
  /** Position sur le terrain, en % (x : gauche-droite, y : 0 = but adverse). */
  terrain: [number, number];
  /** Étapes affichées sur la carte de l'accueil. */
  trajet: string[];
}
const tm = (s: string) => `https://www.transfermarkt.fr/${s}`;

export const lignes: { id: Ligne; nom: string }[] = [
  { id: 'gardien', nom: 'Gardien' }, { id: 'defenseurs', nom: 'Défenseurs' },
  { id: 'milieux', nom: 'Milieux' }, { id: 'attaquants', nom: 'Attaquants' },
];

export const joueurs: Joueur[] = [
  { slug: 'zigui-yoro', nom: 'Zigui Yoro', initiales: 'ZY', ligne: 'gardien', poste: 'Gardien de but', nationalite: "Côte d'Ivoire",
    club: "Stella Club d'Adjamé",
    texte: "Gardien de but ivoirien du Stella Club d'Adjamé, Zigui Yoro a remporté la Coupe UFOA-B U20 2025 avec la Côte d'Ivoire. Il a été élu meilleur gardien du tournoi.",
    parcours: ["Côte d'Ivoire U20", "Côte d'Ivoire U23"], transfermarkt: tm('zigui-yoro/profil/spieler/1344494'),
    terrain: [50, 91], trajet: ["Côte d'Ivoire"] },
  { slug: 'cherif-camara', nom: 'Chérif Camara', initiales: 'CC', ligne: 'defenseurs', poste: 'Défenseur central', nationalite: 'Guinée',
    club: 'Olympique Béja (Tunisie)',
    texte: "Défenseur central guinéen de l'Olympique Béja, en première division tunisienne, Chérif Camara est passé par le Hafia FC et l'Étoile du Sahel. Il a porté le maillot de la Guinée U23.",
    parcours: ['Hafia FC', 'Étoile du Sahel', 'Guinée U23'], transfermarkt: tm('cherif-camara/profil/spieler/543525'),
    terrain: [24, 75], trajet: ['Guinée', 'Sousse', 'Béja'] },
  { slug: 'ibrahima-conde', nom: 'Ibrahima Condé', initiales: 'IC', ligne: 'defenseurs', poste: 'Défenseur central', nationalite: 'Guinée',
    club: 'Libre', libre: true,
    texte: "Défenseur central et international guinéen, Ibrahima Condé a remporté plusieurs titres de champion de Guinée avec le Horoya AC. Il a ensuite joué en Afrique du Sud, aux Marumo Gallants. Il est actuellement libre.",
    parcours: ['Horoya AC', 'Marumo Gallants', 'Guinée A'], transfermarkt: tm('ibrahima-conde/profil/spieler/457624'),
    terrain: [50, 77], trajet: ['Guinée', 'Afrique du Sud'] },
  { slug: 'israel-odaleko-gabriel', nom: 'Israel Odaleko Gabriel', initiales: 'IO', ligne: 'defenseurs', poste: 'Défenseur central', nationalite: 'Nigeria',
    club: 'FC Sparta Brno (Tchéquie)',
    texte: "Défenseur central nigérian, Israel Odaleko Gabriel évolue en Tchéquie. Passé par Blansko, il a rejoint le FC Sparta Brno en juillet 2026.",
    parcours: ['SK Líšeň', 'Artis Brno B', 'Blansko'], transfermarkt: tm('israel-odaleko-gabriel/profil/spieler/1236304'),
    terrain: [76, 75], trajet: ['Nigeria', 'Brno'] },
  { slug: 'gaoussou-siby', nom: 'Gaoussou Siby', initiales: 'GS', ligne: 'milieux', poste: 'Milieu central', nationalite: 'Guinée',
    club: null,
    texte: "Milieu central et international guinéen, Gaoussou Siby a construit son parcours en première division guinéenne, notamment au Wakriya AC et au Hafia FC.",
    parcours: ['Wakriya AC', 'Hafia FC', 'Milo FC', 'Guinée A'], transfermarkt: tm('gaoussou-siby/profil/spieler/970079'),
    terrain: [32, 50], trajet: ['Guinée'] },
  { slug: 'stephan-aniekan', nom: 'Stephan Aniekan', initiales: 'SA', ligne: 'milieux', poste: 'Milieu défensif', nationalite: 'Cameroun',
    club: 'Libre', libre: true,
    texte: "Milieu défensif camerounais, Stephan Aniekan a été capitaine du Fovu de Baham. Il s'est engagé en 2024 avec les Nchanga Rangers, en première division zambienne. Il est actuellement libre.",
    parcours: ['Fovu de Baham', 'Nchanga Rangers'], transfermarkt: tm('stephan-aniekan/profil/spieler/863907'),
    terrain: [50, 62], trajet: ['Cameroun', 'Zambie'] },
  { slug: 'faustin-kitoko', nom: 'Faustin Kitoko', initiales: 'FK', ligne: 'milieux', poste: 'Milieu central', nationalite: 'RD Congo',
    club: 'Libre', libre: true,
    texte: "Milieu central congolais (RD Congo), Faustin Kitoko a joué au Flambeau du Centre, au Burundi, puis au Rayon Sports, au Rwanda. Il est actuellement libre.",
    parcours: ['Flambeau du Centre', 'Rayon Sports'], transfermarkt: tm('faustin-kitoko/profil/spieler/1462498'),
    videos: [{ id: 'ZdxxSqG6ATc', titre: 'Faustin Kitoko, saison 2026/2027' }],
    terrain: [68, 50], trajet: ['RD Congo', 'Burundi', 'Rwanda'] },
  { slug: 'clinton-njie', nom: "Clinton N'Jie", initiales: 'CN', ligne: 'attaquants', poste: 'Ailier droit', nationalite: 'Cameroun',
    club: 'Libre', libre: true,
    texte: "International camerounais, Clinton N'Jie a joué à Lyon, Tottenham, Marseille, au Dynamo Moscou, à Sivasspor et au Rapid Bucarest. Il est actuellement libre.",
    parcours: ['Lyon', 'Tottenham', 'Marseille', 'Dynamo Moscou', 'Sivasspor', 'Rapid Bucarest'], transfermarkt: tm('clinton-njie/profil/spieler/241119'),
    terrain: [84, 21], trajet: ['Cameroun', 'Lyon', 'Londres', 'Marseille', 'Moscou', 'Sivas', 'Bucarest'] },
  { slug: 'ibrahim-abdullahi', nom: 'Ibrahim Abdullahi', initiales: 'IA', ligne: 'attaquants', poste: 'Ailier gauche', nationalite: 'Nigeria',
    club: 'Abia Warriors (Nigeria)',
    texte: "Ailier gauche nigérian des Abia Warriors, Ibrahim Abdullahi est passé par Kano Pillars, Bayelsa United et Ikorodu City. Il a disputé la Coupe du monde U20 2023 avec le Nigeria.",
    parcours: ['Kano Pillars', 'Bayelsa United', 'Ikorodu City', 'Nigeria U20'], transfermarkt: tm('ibrahim-abdullahi/profil/spieler/1137424'),
    terrain: [15, 24], trajet: ['Nigeria'] },
  { slug: 'mamady-oulare', nom: 'Mamady Oulare', initiales: 'MO', ligne: 'attaquants', poste: 'Avant-centre', nationalite: 'Guinée',
    club: 'FC Nzidane (Mauritanie)',
    texte: "Avant-centre guinéen, Mamady Oulare évolue en Mauritanie, au FC Nzidane. Il est passé par Bylis et Tomori, en Albanie, puis par l'AS Kaloum, en Guinée.",
    parcours: ['Bylis', 'Tomori Berat', 'AS Kaloum'], transfermarkt: tm('mamady-oulare/profil/spieler/1184295'),
    videos: [{ id: 'RytsB4ZFmnQ', titre: 'Mamady Oulare, saison 2026/2027' }],
    terrain: [37, 11], trajet: ['Guinée', 'Albanie', 'Mauritanie'] },
  { slug: 'jude-enow-enow', nom: 'Jude Enow Enow', initiales: 'JE', ligne: 'attaquants', poste: 'Ailier droit', nationalite: 'Cameroun',
    club: 'Colombe Sportive (Cameroun)',
    texte: "Ailier droit camerounais de la Colombe Sportive, Jude Enow Enow s'est révélé avec Victoria United. Il a été distingué comme révélation au Ballon d'Or camerounais 2024.",
    parcours: ['Victoria United', 'Grassrunners'], transfermarkt: tm('jude-enow-enow/profil/spieler/1304905'),
    videos: [{ id: 'AGIzxxe7MFc', titre: 'Jude Enow Enow, saison 2026/2027' }],
    terrain: [84, 34], trajet: ['Cameroun'] },
  { slug: 'brad-olouonodia', nom: 'Brad Olouonodia', initiales: 'BO', ligne: 'attaquants', poste: 'Avant-centre', nationalite: 'Gabon',
    club: 'AS Mangasport (Gabon)',
    texte: "Avant-centre gabonais de l'AS Mangasport, Brad Olouonodia a rejoint le club en 2024 en provenance du Missile FC. Il a marqué en Ligue des champions de la CAF en septembre 2026.",
    parcours: ['Missile FC'], transfermarkt: tm('brad-olouonodia/profil/spieler/1479932'),
    videos: [{ id: 'QebTvMy9RX0', titre: 'Brad Olouonodia contre Lambaréné Athletic Club, 26 décembre 2026' }],
    terrain: [63, 11], trajet: ['Gabon'] },
];

/** Coordonnées [longitude, latitude] des étapes. Un pays est situé à sa ville principale. */
export const lieux: Record<string, [number, number]> = {
  "Côte d'Ivoire": [-4.02, 5.35], 'Guinée': [-13.6, 9.6], 'Mauritanie': [-15.9, 18.1], 'Nigeria': [3.4, 6.5], 'Cameroun': [9.7, 4.05], 'Gabon': [13.2, -1.6],
  'RD Congo': [15.3, -4.3], 'Burundi': [29.4, -3.4], 'Rwanda': [30.1, -1.9], 'Zambie': [27.9, -12.5], 'Afrique du Sud': [28.0, -26.2],
  'Sousse': [10.6, 35.8], 'Béja': [9.2, 36.7], 'Albanie': [19.9, 40.7], 'Brno': [16.6, 49.2], 'Lyon': [4.8, 45.8], 'Londres': [-0.1, 51.5],
  'Marseille': [5.4, 43.3], 'Moscou': [37.6, 55.7], 'Sivas': [37.0, 39.7], 'Bucarest': [26.1, 44.4],
};
