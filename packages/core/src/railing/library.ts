// Knihovna zábradlí (základ 21): sada pravidel ČSN 74 3305 a tři typy – ocel se svislými pruty (výchozí,
// nelezitelná), ocel s vodorovnými lanky (cílový vzor uživatele, katalog 9b) a sklo. S prvním zábradlím se
// zkopírují do projektu. Hodnoty pravidel jsou z druhotných zdrojů (docs/schodiste-rozbor.md část 2) –
// `verified: false`, dokud je uživatel neověří (railingRules.update).
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { RailingRules, RailingType } from './types.ts';

export const RAILING_LIBRARY_ID = 'bim-light-railings';

export const RAILING_RULES_LIBRARY: Omit<RailingRules, 'id'> = {
  key: 'csn-74-3305',
  name: 'ČSN 74 3305 – ochranná zábradlí',
  source: 'ČSN 74 3305 (2008) podle STN 74 3305 a učebnic – k ověření',
  verified: false,
  requiredFrom: 500,
  heightLow: 900,
  depthLow: 3000,
  height: 1000,
  depthHigh: 12000,
  heightHigh: 1100,
  gapMax: 120,
  nonClimbable: true,
  extensionMin: 150,
};

type LibType = Omit<RailingType, 'id' | 'mark' | 'source'> & {
  readonly key: string;
  readonly materials: { rail: string; posts: string; infill: string };
};

/** Výchozí kotvení a místo sloupku na stupni (shora, uprostřed stupně, kotvení z boku 150). */
export const POST_PLACEMENT = { mount: 'top', onTread: 'middle', anchor: 150 } as const;

export const RAILING_TYPE_LIBRARY: readonly LibType[] = [
  {
    key: 'ocel-pruty',
    name: 'Ocel – svislé pruty',
    topRail: { profile: 'round', width: 42, depth: 42, materialId: null },
    posts: { profile: 'rect-tube', width: 40, depth: 40, spacing: 1200, materialId: null, ...POST_PLACEMENT },
    infill: { kind: 'bars', spacing: 110, size: 16, bottomGap: 100, materialId: null },
    extensionStart: 300,
    extensionEnd: 300,
    end: 'straight',
    materials: { rail: 'steel', posts: 'steel', infill: 'steel' },
  },
  {
    key: 'ocel-lanka',
    name: 'Ocel – vodorovná lanka',
    topRail: { profile: 'rect', width: 60, depth: 12, materialId: null },
    posts: { profile: 'rect-tube', width: 40, depth: 40, spacing: 1200, materialId: null, ...POST_PLACEMENT },
    infill: { kind: 'cables', spacing: 100, size: 6, bottomGap: 100, materialId: null },
    extensionStart: 300,
    extensionEnd: 300,
    end: 'straight',
    materials: { rail: 'steel', posts: 'steel', infill: 'steel' },
  },
  {
    key: 'sklo',
    name: 'Sklo s madlem',
    topRail: { profile: 'round', width: 42, depth: 42, materialId: null },
    posts: { profile: 'rect-tube', width: 40, depth: 40, spacing: 1200, materialId: null, ...POST_PLACEMENT },
    infill: { kind: 'glass', spacing: 0, size: 17, bottomGap: 60, materialId: null },
    extensionStart: 300,
    extensionEnd: 300,
    end: 'straight',
    materials: { rail: 'steel', posts: 'steel', infill: 'glass' },
  },
];

export const DEFAULT_RAILING_TYPE_KEY = 'ocel-pruty';

/** Další volná značka Z1, Z2… */
export function nextRailingMark(m: Model): string {
  const used = new Set(Object.values(m.railingTypes ?? {}).map((t) => t.mark));
  let i = 1;
  while (used.has(`Z${i}`)) i++;
  return `Z${i}`;
}

/** Sada pravidel v projektu; chybí-li, zkopíruje se z knihovny. */
export function ensureRailingRules(model: Model, newId: IdGenerator): { model: Model; rulesId: Id } {
  const have = Object.values(model.railingRules ?? {})[0];
  if (have) return { model, rulesId: have.id };
  const r: RailingRules = { ...RAILING_RULES_LIBRARY, id: newId() };
  return { model: { ...model, railingRules: { [r.id]: r } }, rulesId: r.id };
}

const matId = (m: Model, key: string): Id | null =>
  Object.values(m.materials).find((x) => x.source?.itemId === key)?.id ?? null;

/** Typ ze vzoru knihovny s materiály projektu a další volnou značkou. */
export function railingTypeFromLibrary(m: Model, key: string, id: Id): RailingType {
  const item = RAILING_TYPE_LIBRARY.find((x) => x.key === key) ?? (RAILING_TYPE_LIBRARY[0] as LibType);
  const { key: itemId, materials, ...rest } = item;
  return {
    ...rest,
    id,
    mark: nextRailingMark(m),
    topRail: { ...rest.topRail, materialId: matId(m, materials.rail) },
    posts: { ...rest.posts, materialId: matId(m, materials.posts) },
    infill: { ...rest.infill, materialId: matId(m, materials.infill) },
    source: { libraryId: RAILING_LIBRARY_ID, itemId, version: 1 },
  };
}

/** Typy zábradlí v projektu; chybí-li, zkopíruje se celá knihovna. Vrací id typu podle klíče (výchozí pruty). */
export function ensureRailingTypes(
  model: Model,
  newId: IdGenerator,
  key = DEFAULT_RAILING_TYPE_KEY,
): { model: Model; typeId: Id } {
  const types = Object.values(model.railingTypes ?? {});
  if (types.length) {
    const t = types.find((x) => x.source?.itemId === key) ?? types[0];
    return { model, typeId: t?.id ?? '' };
  }
  let m = model;
  let typeId = '';
  for (const { key: k } of RAILING_TYPE_LIBRARY) {
    const t = railingTypeFromLibrary(m, k, newId());
    m = putRailingType(m, t);
    if (k === key) typeId = t.id;
  }
  return { model: m, typeId };
}

export const putRailingType = (m: Model, t: RailingType): Model => ({
  ...m,
  railingTypes: { ...m.railingTypes, [t.id]: t },
});

export const railingTypeUsage = (m: Model, typeId: Id): number =>
  Object.values(m.railings ?? {}).filter((r) => r.typeId === typeId).length;
