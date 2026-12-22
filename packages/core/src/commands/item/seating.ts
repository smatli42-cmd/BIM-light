// Osazení typu předmětu do nábytku (základ 19, rozhodnutí uživatele 2026-12-22): kontrola proti šabloně a typ
// s požadovaným osazením pro vložení kusu. Osazení nese typ – jiné osazení téhož předmětu = jiný typ.
import type { Id } from '../../ids/index.ts';
import { faceOf } from '../../item/mount-types.ts';
import { facePose } from '../../item/face-frame.ts';
import {
  maxAbove,
  resolveSeating,
  seatingClashes,
  seatingOf,
  SEATING_KINDS,
  SEATING_NAMES,
  type Seating,
  type SeatingKind,
} from '../../item/seating/index.ts';
import { sourceKey, typeTemplate } from '../../item/template-for.ts';
import type { ItemTemplate } from '../../item/templates/index.ts';
import type { ItemParams, ItemType } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';
import { nextMark, putItemType } from './shared.ts';

export const SEATING_SCHEMA: JsonSchema = {
  ...S.object(
    {
      kind: S.enumOf(SEATING_KINDS, 'top = na desku, recessed = zapuštěné, under = pod desku'),
      above: S.number('jen recessed: kolik mm okraje zůstane nad deskou (0 = do roviny); chybí = výchozí', {
        minimum: 0,
      }),
    },
    ['kind'],
  ),
  description:
    'osazení do pracovní desky nebo dílce nábytku; povolené volby, výchozí a největší above vrací item.templates › ' +
    'seating (předmět bez seating osazení nemá)',
};

/** Osazení zkontrolované proti šabloně a mírám `p`; výchozí hodnoty se neukládají. */
export function checkedSeating(t: ItemTemplate, s: Seating, p: ItemParams): Seating {
  const spec =
    t.seating ?? fail('invalid-params', `seating: ${t.name} se do nábytku nezapouští – osazení nemá`);
  if (!spec.kinds.includes(s.kind))
    fail(
      'invalid-params',
      `seating: ${t.name} nejde osadit „${SEATING_NAMES[s.kind]}“ (jde ${spec.kinds.map((k) => `${k} = ${SEATING_NAMES[k].toLowerCase()}`).join(', ')})`,
    );
  if (s.above === undefined) return { kind: s.kind };
  if (s.kind !== 'recessed')
    fail('invalid-params', 'seating.above: výška nad deskou je jen u zapuštěného osazení');
  const max = maxAbove(t, p);
  if (s.above < 0 || s.above > max)
    fail('invalid-params', `seating.above: ${s.above} mm mimo rozsah 0 – ${max} mm`);
  return { kind: s.kind, above: s.above };
}

const SUFFIX = / – (na desku|zapuštěné|pod desku)$/;

/** Název typu s osazením („Umyvadlová mísa – pod desku“). */
const seatedName = (name: string, kind: SeatingKind) =>
  `${name.replace(SUFFIX, '')} – ${SEATING_NAMES[kind].toLowerCase()}`;

/** Typ s novým osazením; null = zpět na výchozí šablony. */
export function withSeating(m: Model, t: ItemType, s: Seating | null | undefined): ItemType {
  if (s === undefined) return t;
  const { seating: _old, ...rest } = t;
  const tpl = typeTemplate(m, t);
  const seating = s && checkedSeating(tpl, s, t.params);
  const kind = seating?.kind ?? tpl.seating?.kinds[0];
  // Název, který osazení nese z vložení, jde s ním; vlastní název se nemění.
  const name = kind && SUFFIX.test(t.name) ? seatedName(t.name, kind) : t.name;
  return { ...rest, name, ...(seating && { seating }) };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Typ s osazením `s` ke vložení: tento, jiný typ téže šablony a měr, nebo nová kopie s dalším označením. */
export function typeSeated(
  m: Model,
  t: ItemType,
  s: Seating | undefined,
  newId: () => Id,
): { model: Model; type: ItemType } {
  if (!s) return { model: m, type: t };
  const tpl = typeTemplate(m, t);
  const want = resolveSeating(tpl, checkedSeating(tpl, s, t.params), t.params);
  const fits = (x: ItemType) => same(seatingOf(tpl, x, x.params), want);
  if (fits(t)) return { model: m, type: t };
  const twin = Object.values(m.itemTypes).find(
    (x) =>
      sourceKey(x.source) === sourceKey(t.source) &&
      same(x.params, t.params) &&
      same(x.materials, t.materials) &&
      fits(x),
  );
  if (twin) return { model: m, type: twin };
  const type: ItemType = {
    ...withSeating(m, t, s),
    id: newId(),
    name: seatedName(t.name, s.kind),
    mark: nextMark(m, tpl),
  };
  return { model: putItemType(m, type), type };
}

/** Po změně osazení typu se každý jeho kus musí vejít do desky, na které leží (jinak chyba, ne tiché uvolnění). */
export function checkSeated(m: Model, typeId: Id): void {
  const lost = Object.values(m.items).filter((it) => {
    const face = it.typeId === typeId ? faceOf(it) : undefined;
    return !!face && !facePose(m, it, face);
  });
  if (lost.length)
    fail(
      'invalid',
      `seating: ${lost.length} ks se s tímto osazením do desky nevejde (otvor by vyšel přes hranu) – posuň je dál ` +
        'od hrany nebo zvol jiné osazení',
    );
}

/** Upozornění na kolize osazených kusů se skříňkou. */
export const seatingNotes = (m: Model, itemIds: readonly Id[]): string[] =>
  itemIds.flatMap((itemId) => seatingClashes(m, { itemId }).map((c) => c.message));
