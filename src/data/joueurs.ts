import contenu from './contenu.json';
import tousLieux from '../../serveur/lieux.js';
// Le contenu se modifie dans l'espace admin. Sans base branchée, il vient de base.json (voir scripts/charger.mjs).
export type Ligne = 'gardien' | 'defenseurs' | 'milieux' | 'attaquants';
export interface Joueur {
  slug: string; nom: string; initiales: string; ligne: Ligne; poste: string; nationalite: string;
  /** Club affiché. null = à confirmer, donc jamais affiché. */
  club: string | null; libre?: boolean; texte: string; parcours: string[]; transfermarkt: string;
  videos?: { id: string; titre: string }[];
  /** Position sur le terrain, en % (x : gauche-droite, y : 0 = but adverse). */
  terrain: [number, number];
  /** Étapes affichées sur la carte de l'accueil. */
  trajet: string[];
  /** Affiché sur la page d'accueil. */
  vedette?: boolean;
  /** Version anglaise. Vide : composée avec les faits de la fiche. */
  en?: { texte?: string };
}
export const lignes: { id: Ligne; nom: string }[] = [
  { id: 'gardien', nom: 'Gardien' }, { id: 'defenseurs', nom: 'Défenseurs' },
  { id: 'milieux', nom: 'Milieux' }, { id: 'attaquants', nom: 'Attaquants' },
];
export const joueurs = contenu.joueurs as unknown as Joueur[];
/** Coordonnées [longitude, latitude] des étapes. */
export const lieux = tousLieux as unknown as Record<string, [number, number]>;
