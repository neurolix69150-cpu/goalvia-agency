import { site } from '../data/site';
import { joueurs } from '../data/joueurs';
const pages = ['/', '/agence', '/services', '/joueurs', '/equipe', '/contact', '/mentions-legales', '/confidentialite', ...joueurs.map((j) => `/joueurs/${j.slug}`)];
export const GET = () => new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) => `<url><loc>${site.url}${p}</loc></url>`).join('')}</urlset>`);
