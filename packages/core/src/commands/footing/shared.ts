// Společné pro příkazy základů: vyhledání, typ z knihovny, vztah ke stěně a půdorys základů s prvním základem.
import { foundation, soleOf, type FootingSolved } from '../../footing/foundation.ts';
import {
  DEFAULT_FOOTING_KEY,
  DEFAULT_PAD_KEY,
  FOOTING_LIBRARY,
  footingTypeFromLibrary,
  libraryFootingType,
} from '../../footing/library.ts';
import {
  DEFAULT_FOOTING_BOTTOM,
  FOOTING_AXES,
  type Footing,
  type FootingAxis,
  type FootingManual,
  type FootingTop,
  type FootingType,
  type FoundationRelation,
} from '../../footing/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import { IFC_CLASS } from '../../model/categories.ts';
import type { Model, Status, VariantRef } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { putView } from '../../model/update.ts';
import type { View } from '../../view/types.ts';
import { freeViewName, workingViewOf } from '../../view/working.ts';
import { DEFAULT_CUT_HEIGHT } from '../../wall/layers.ts';
import type { Wall } from '../../wall/types.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';
import { ensureMaterial } from '../wall-type/load.ts';

export const GROUP = 'Základy';

export const TYPE_SCHEMA = {
  type: 'string' as const,
  description: `id typu základu v projektu, nebo klíč knihovny (${FOOTING_LIBRARY.map((t) => `${t.key} = ${t.name}`).join(', ')}); chybí = ${DEFAULT_FOOTING_KEY}, u patky ${DEFAULT_PAD_KEY}`,
};
export const TOP_SCHEMA = {
  ...S.object(
    {
      at: S.enumOf(
        ['slab', 'host', 'level'],
        'slab = spodek nosné vrstvy desky nad základem, host = spodek stěny nebo sloupku, level = výška od podlahy podlaží',
      ),
      offset: S.number('odsazení nahoru (mm); u level výška od podlahy podlaží'),
    },
    ['at'],
  ),
  description: 'horní líc základu',
};
export const BOTTOM_SCHEMA = S.number('základová spára od podlahy podlaží (mm, dolů záporně, např. −1300)');

export const footingOf = (m: Model, id: Id): Footing =>
  m.footings[id] ?? fail('not-found', `Základ ${id} neexistuje`);
export const footingTypeOf = (m: Model, id: Id): FootingType =>
  m.footingTypes[id] ?? fail('not-found', `Typ základu ${id} neexistuje`);

export const putFootings = (m: Model, list: readonly Footing[]): Model => ({
  ...m,
  footings: { ...m.footings, ...Object.fromEntries(list.map((f) => [f.id, f])) },
});
export const putFootingType = (m: Model, t: FootingType): Model => ({
  ...m,
  footingTypes: { ...m.footingTypes, [t.id]: t },
});

/** Volná značka typu (Z1, Z2… u pasů, P1, P2… u patek); obsazená se posune na další číslo. */
export function freeFootingMark(m: Model, wanted: string): string {
  const taken = new Set(Object.values(m.footingTypes).map((t) => t.mark));
  if (!taken.has(wanted)) return wanted;
  const letter = /^\p{L}+/u.exec(wanted)?.[0] ?? 'Z';
  for (let i = 1; ; i++) if (!taken.has(`${letter}${i}`)) return `${letter}${i}`;
}

export const freeFootingTypeName = (m: Model, name: string): string =>
  uniqueName(
    Object.values(m.footingTypes).map((t) => t.name),
    name,
  );

/** Typ podle id nebo klíče knihovny; typ z knihovny (a jeho materiály) se do projektu doplní jednou. */
export function ensureFootingType(
  m: Model,
  ref: string | undefined,
  newId: IdGenerator,
): { model: Model; type: FootingType } {
  const known = ref ? m.footingTypes[ref] : undefined;
  if (known) return { model: m, type: known };
  const key = ref ?? DEFAULT_FOOTING_KEY;
  const item =
    libraryFootingType(key) ?? fail('not-found', `Typ základu ${key} není v projektu ani v knihovně`);
  const own = Object.values(m.footingTypes).find((t) => t.source?.itemId === key);
  if (own) return { model: m, type: own };
  const ids = new Map<string, Id>();
  let model = m;
  for (const p of item.parts) {
    const r = ensureMaterial(model, p.material, newId);
    model = r.model;
    ids.set(p.material, r.id);
  }
  const made = footingTypeFromLibrary(item, (k) => ids.get(k) ?? '', newId);
  const type = {
    ...made,
    mark: freeFootingMark(model, made.mark),
    name: freeFootingTypeName(model, made.name),
  };
  return { model: putFootingType(model, type), type };
}

/** Styl půdorysu základů: Projekt, jinak styl pracovního okna podlaží. */
function planStyle(m: Model, storeyId: Id): Id {
  const own = Object.values(m.display.styles).find((s) => s.name === 'Projekt');
  return own?.id ?? workingViewOf(m, storeyId)?.styleId ?? Object.keys(m.display.styles)[0] ?? '';
}

/** Půdorys základů podlaží; založí se s prvním základem (návrh 3.10). */
export function withFoundationView(m: Model, storeyId: Id, newId: IdGenerator): Model {
  if (Object.values(m.views).some((v) => v.kind === 'foundation' && v.storeyId === storeyId)) return m;
  const styleId = planStyle(m, storeyId);
  const view: View = {
    id: newId(),
    name: freeViewName(m, 'Základy'),
    storeyId,
    kind: 'foundation',
    crop: null,
    scale: m.display.styles[styleId]?.defaultScale ?? 50,
    styleId,
    local: {},
    activeAnnotationLayerId: null,
    cutPlane: DEFAULT_CUT_HEIGHT,
    elementOverrides: {},
    phaseFilterId: null,
    saved: true,
  };
  return putView(m, view);
}

/** Základy v poli id; všechny musí mít tentýž tvar (hromadná úprava). */
export const IDS_SCHEMA = {
  type: 'array' as const,
  minItems: 1,
  items: S.id,
  description: 'základy (foundation.list)',
};
export const notesOf = (m: Model, ids: readonly Id[]): string[] => {
  const own = new Set(ids);
  return heightNotes(foundation(m).filter((s) => own.has(s.footing.id)));
};

/** Osa a přesah nových pasů (info box nástroje Pas); chybí = podle typu. */
export interface NewFootingPlace {
  readonly axis?: FootingAxis;
  readonly offset?: number;
  /** Přesah volného konce (mm); konec v rohu nebo v T se spojí dál sám. */
  readonly extension?: number;
}

export const PLACE_SCHEMA = {
  axis: S.enumOf([...FOOTING_AXES], 'osa pasu vůči nosné vrstvě stěny (chybí = podle typu)'),
  offset: S.number('odsazení osy (mm, kladně k vnější straně stěny)', { minimum: -5000, maximum: 5000 }),
  extension: S.number('přesah volného konce za stěnu (mm; chybí = podle typu)', {
    minimum: 0,
    maximum: 5000,
  }),
};

/** Zapíše osu a přesah nových pasů jako jejich ruční hodnoty; co odpovídá typu, se nezapisuje. */
export function placedFootings(m: Model, ids: readonly Id[], p: NewFootingPlace): Model {
  const own = new Set(ids);
  const list = foundation(m).filter((s) => own.has(s.footing.id));
  return putFootings(
    m,
    list.map(({ footing, type, ends }) => {
      const by = p.extension === undefined || p.extension === type.endExtension ? null : p.extension;
      const at = (e: 'start' | 'end') => (ends[e] === 'free' ? by : null);
      const free = by !== null && (at('start') !== null || at('end') !== null);
      const manual: FootingManual = {
        ...(p.axis && p.axis !== type.axis && { axis: p.axis }),
        ...(p.offset && { offset: p.offset }),
        ...(free && { ends: [at('start'), at('end')] as const }),
      };
      return Object.keys(manual).length ? { ...footing, manual } : footing;
    }),
  );
}

export interface NewFooting {
  readonly wall: Wall;
  readonly type: FootingType;
  readonly top?: Partial<FootingTop> | undefined;
  readonly bottom?: number | undefined;
  /** Chybí = podle stěny. */
  readonly status?: Status | undefined;
}

/** Základ pod stěnou a jeho vztah (varianta podle stěny, stav bez zadaného také). */
export function footingUnderWall(
  n: NewFooting,
  newId: IdGenerator,
  variant: VariantRef,
): { footing: Footing; relation: FoundationRelation } {
  const footing: Footing = {
    id: newId(),
    ifcClass: IFC_CLASS.footing,
    category: 'footing',
    discipline: n.wall.discipline,
    status: n.status ?? n.wall.status,
    variant: n.wall.variant ?? variant,
    storeyId: n.wall.storeyId,
    typeId: n.type.id,
    place: { on: 'host' },
    top: { at: n.top?.at ?? n.type.top ?? 'slab', offset: n.top?.offset ?? 0 },
    bottom: n.bottom ?? DEFAULT_FOOTING_BOTTOM,
  };
  return { footing, relation: { id: newId(), kind: 'foundation', footingId: footing.id, hostId: n.wall.id } };
}

/** Základová spára musí ležet pod horním lícem aspoň o 100 mm. */
export function checkDepth(m: Model, ids: readonly Id[]): Model {
  const own = new Set(ids);
  const bad = foundation(m).find((s) => own.has(s.footing.id) && s.range.top - soleOf(s).high < 100);
  if (bad)
    fail(
      'invalid',
      `Základová spára ${Math.round(soleOf(bad).high)} musí být pod horním lícem základu ${Math.round(bad.range.top)} (aspoň o 100 mm)`,
    );
  return m;
}

/** Hlášky k výškám: bednění mimo modul, chybějící deska. */
export function heightNotes(list: readonly FootingSolved[]): string[] {
  const rest = Math.max(0, ...list.map((s) => Math.round(s.rest)));
  const noSlab = list.some((s) => s.range.noSlab);
  return [
    ...(rest
      ? [`Bednění nevyšlo na celé tvárnice, pas je o ${rest} mm vyšší. Uprav spáru, nebo to tak nech.`]
      : []),
    ...(noSlab ? ['Nad základem není nosná deska, horní líc je spodek stěny nebo sloupku.'] : []),
  ];
}
