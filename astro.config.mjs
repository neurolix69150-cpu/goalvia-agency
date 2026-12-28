import { defineConfig } from 'astro/config';
// Le même code produit le site (dist) et le contenu de l'application (dist-app).
export default defineConfig({
  site: 'https://www.goalviaagency.com',
  output: 'static',
  trailingSlash: 'never',
  devToolbar: { enabled: false },
  build: { format: 'file', inlineStylesheets: 'never', assets: 'assets' },
  vite: { build: { assetsInlineLimit: 0 } },
});
