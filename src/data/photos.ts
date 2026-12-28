import { existsSync } from 'node:fs';
import { join } from 'node:path';
/** Une photo déposée dans public/photos avec le bon nom remplace automatiquement les initiales. */
export function photo(nom: string): string | null {
  for (const ext of ['webp', 'png', 'jpg']) {
    if (existsSync(join(process.cwd(), 'public/photos', `${nom}.${ext}`))) return `/photos/${nom}.${ext}`;
  }
  return null;
}
