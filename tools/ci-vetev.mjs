// Co CI udělá s větví (docs/postup-ci-prepinace.md): `main` a stará `nahled` jako dosud; `auto/<jméno>` se po
// zelené CI sama sloučí do main (fast-forward) a nasadí; `nahledy/<jméno>` dostane vlastní náhled
// …/BIM-light/nahled/<jméno>/; `prace` = vydaná pracovní verze …/BIM-light/prace/. Ostatní větve CI nespouští.
// Použití v CI: node tools/ci-vetev.mjs <jméno větve> >> "$GITHUB_OUTPUT"  → kind=…, base=…, artifact=…
import { pathToFileURL } from 'node:url';

/** Jména podsložek, která v náhledu zabírá stará větev `nahled` (sestavení Vite) – náhled větve je mít nesmí. */
const RESERVED = new Set(['assets', 'nahled']);

/** Jméno náhledu z větve `nahledy/<jméno>`: malá písmena, číslice a pomlčky, nejvýš 40 znaků; jinak null. */
export function previewSlug(branch) {
  if (!branch.startsWith('nahledy/')) return null;
  const slug = branch
    .slice('nahledy/'.length)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return slug && !RESERVED.has(slug) ? slug : null;
}

/** Druh větve, cesta sestavení (BIM_BASE) a jméno uloženého sestavení; null = větev bez nasazení. */
export function branchTarget(branch) {
  if (branch === 'main') return { kind: 'main', base: '/BIM-light/', artifact: 'web-main' };
  if (branch === 'nahled') return { kind: 'nahled', base: '/BIM-light/nahled/', artifact: 'web-nahled' };
  if (branch === 'prace') return { kind: 'prace', base: '/BIM-light/prace/', artifact: 'web-prace' };
  if (branch.startsWith('auto/') && branch.length > 'auto/'.length)
    return { kind: 'auto', base: '/BIM-light/', artifact: '' };
  const slug = previewSlug(branch);
  if (slug)
    return { kind: 'nahled-vetev', base: `/BIM-light/nahled/${slug}/`, artifact: `web-nahled-${slug}` };
  return null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const target = branchTarget(process.argv[2] ?? '');
  if (target) for (const [k, v] of Object.entries(target)) console.log(`${k}=${v}`);
  else console.log('kind=');
}
