import { joueurs } from '../data/joueurs';
// Lu par l'application au démarrage : un club corrigé sur le site l'est aussi dans l'app, sans repasser par les stores.
export const GET = () => new Response(JSON.stringify({ clubs: Object.fromEntries(joueurs.map((j) => [j.slug, { club: j.club ?? '', libre: !!j.libre }])) }));
