import { site } from '../data/site';
export const GET = () => new Response(site.ouvert ? `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
