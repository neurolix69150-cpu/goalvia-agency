import contenu from '../data/contenu.json';
// Contenu publié. Lu par l'admin (pour savoir si la mise en ligne est terminée) et par la construction de l'application.
export const GET = () => new Response(JSON.stringify(contenu));
