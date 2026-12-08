// Vestavěné šablony (návrh šablon a pohledů 4.2, Rozhodl Code 10): vznikají z kódu, ne jako soubory v repu,
// takže je vždy drží aktuální testy a migrace. Verze = SCHEMA_VERSION (mění se s programem).
import type { IdGenerator } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { SCHEMA_VERSION } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { HOUSE } from '../samples/house.ts';
import { templateModel } from './strip.ts';
import type { Template, TemplateMeta } from './types.ts';

export const BUILTIN_BASIC = 'builtin-zakladni';
export const BUILTIN_HOUSE = 'builtin-dum';

interface Builtin extends TemplateMeta {
  readonly build: (newId: IdGenerator) => Template['project'];
}

const meta = (id: string, name: string, description: string) => ({
  id,
  name,
  description,
  version: SCHEMA_VERSION,
  savedAt: '',
});

const BUILTINS: readonly Builtin[] = [
  {
    ...meta(
      BUILTIN_BASIC,
      'BIM-light – základní',
      'Styly Studie, Projekt a Elektro, knihovna typů a materiálů, jedno podlaží 1.NP.',
    ),
    build: (newId) => templateModel(createEmptyProject(newId, 'Šablona')),
  },
  {
    ...meta(
      BUILTIN_HOUSE,
      'Ukázková – rodinný dům',
      'Nastavení ukázkového domu bez prvků: podlaží 1.PP–2.NP, uložené pohledy ve složkách, vlastní styly.',
    ),
    build: (newId) => templateModel(buildSample(HOUSE, newId)),
  },
];

/** Hlavičky vestavěných šablon (bez stavby modelu). */
export const builtinTemplates = (): readonly TemplateMeta[] => BUILTINS.map(({ build: _b, ...m }) => m);

export const isBuiltinTemplate = (id: string) => BUILTINS.some((b) => b.id === id);

/** Vestavěná šablona s modelem; null = neznámé id. */
export function builtinTemplate(id: string, newId: IdGenerator): Template | null {
  const b = BUILTINS.find((x) => x.id === id);
  if (!b) return null;
  const { build, ...m } = b;
  return { ...m, project: build(newId) };
}
