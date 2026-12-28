import contenu from './contenu.json';
export interface Membre { slug: string; nom: string; initiales: string; role: string; groupe: string; texte: string; en?: { role?: string; texte?: string } }
export interface Service { slug: string; nom: string; icone: string; texte: string; en?: { nom?: string; texte?: string } }
export const equipe = contenu.equipe as Membre[];
export const services = contenu.services as Service[];
