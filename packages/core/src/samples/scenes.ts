// Testovací scény k posledním krokům a opravám (pokyn uživatele 2026-11-26): v každé je přesně to, co
// se naposledy dělalo, aby se nemuselo pokaždé kreslit znovu.
//
// Seznam se sestaví sám (průzkum postupu 4.3, méně kolizí souběžných sessions): nová scéna = nový soubor
// `scenes-<oblast>.ts` (nebo položka v souboru oblasti) a `npm run scenes`. Ukázky se posbírají ze všech
// exportů těchto souborů (jedna ukázka nebo pole ukázek) a seřadí od nejnovějšího data; v rámci dne
// jsou nové scény nahoře (podle klíče), starší drží zmrazené pořadí z poradi-scen.ts.
import { LEGACY_ORDER } from './poradi-scen.ts';
import * as MODULES from './scenes-moduly.gen.ts';
import type { Sample } from './types.ts';

const isSample = (v: unknown): v is Sample =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Sample).key === 'string' &&
  typeof (v as Sample).build === 'function' &&
  (v as Sample).kind === 'scena';

/** Všechny ukázky z exportů modulů (bez opakování – stejná scéna může být exportovaná víckrát). */
export function collectScenes(modules: readonly Record<string, unknown>[]): Sample[] {
  const found = new Set<Sample>();
  for (const mod of modules)
    for (const v of Object.values(mod)) {
      if (isSample(v)) found.add(v);
      else if (Array.isArray(v)) for (const x of v) if (isSample(x)) found.add(x);
    }
  return [...found];
}

const legacyIndex = new Map(LEGACY_ORDER.map((k, i) => [k, i]));

/** Pořadí: novější datum výš; v rámci dne nové scény (podle klíče) nad staršími (zmrazené pořadí). */
export function sceneOrder(a: Sample, b: Sample): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  const ia = legacyIndex.get(a.key) ?? -1;
  const ib = legacyIndex.get(b.key) ?? -1;
  if (ia !== ib) return ia - ib;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

export const SCENES: readonly Sample[] = collectScenes(Object.values(MODULES)).sort(sceneOrder);
