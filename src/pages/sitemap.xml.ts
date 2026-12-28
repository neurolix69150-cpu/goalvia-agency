import { site } from '../data/site';
import { joueurs } from '../data/joueurs';
import { versEn } from '../i18n';
const pages = ['/', '/agence', '/services', '/joueurs', '/equipe', '/contact', '/mentions-legales', '/confidentialite', ...joueurs.map((j) => `/joueurs/${j.slug}`)];
const u = (p: string) => site.url + p;
const bloc = (p: string, loc: string) => `<url><loc>${u(loc)}</loc><xhtml:link rel="alternate" hreflang="fr" href="${u(p)}"/><xhtml:link rel="alternate" hreflang="en" href="${u(versEn(p))}"/></url>`;
export const GET = () => new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${pages.map((p) => bloc(p, p) + bloc(p, versEn(p))).join('')}</urlset>`);
