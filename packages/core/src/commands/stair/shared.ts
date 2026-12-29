// Společné části příkazů schodiště (S1): popis parametrů pro AI a kontrola hodnot proti projektu.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { heightError, type HeightBinding } from '../../model/height.ts';
import type { Model, Status } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { stairGeometry } from '../../stair/geometry.ts';
import {
  STAIR_CORNERS,
  STAIR_LINE_AT,
  STAIR_RAILINGS,
  type Stair,
  type StairCorner,
  type StairLineAt,
  type StairFooting,
  type StairRailings,
  type StairSupport,
} from '../../stair/types.ts';
import { WINDER_METHODS, type WinderMethod } from '../../stair/winders.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const GROUP = 'Schodiště';

/** Instance – pole, která jdou zadat při vytvoření i změně (Ardit info box schodiště). */
export interface StairFields {
  typeId?: Id;
  lineAt?: StairLineAt;
  width?: number;
  corners?: StairCorner[];
  winderMethod?: WinderMethod;
  landingDepth?: number;
  baseOffset?: number;
  /** Pevná výška (mm); null = do podlaží + topStoreys (Ardit „prázdné = podlaží“). */
  height?: number | null;
  topStoreys?: number;
  topOffset?: number;
  railings?: StairRailings;
  status?: Status;
  supports?: StairSupport[];
  startFooting?: StairFooting | null;
  wallId?: Id | null;
}

export const STAIR_FIELDS: Record<string, JsonSchema> = {
  typeId: { ...S.id, description: 'typ schodiště (stairType.list); chybí = výchozí „Monolitické 170/290“' },
  wallId: {
    oneOf: [S.id, { type: 'null' }],
    description: 'stěna, do které jsou vetknuté stupně konzolového schodiště (null = žádná)',
  },
  lineAt: S.enumOf(STAIR_LINE_AT, 'kde leží zadaná čára v šířce ramene: left / center (osa) / right'),
  width: S.number('čistá šířka ramene (mm), výchozí 1000', { minimum: 300 }),
  corners: {
    type: 'array',
    items: S.enumOf(STAIR_CORNERS, 'landing = podesta, winders = zabíhavé stupně'),
    description:
      'co je v každém vnitřním bodě čáry (výchozí podesta); podesta jen v rovném nebo pravoúhlém lomu, ' +
      'zabíhavé stupně v lomu do 150°',
  },
  winderMethod: S.enumOf(
    WINDER_METHODS,
    'vyrovnání zabíhavých stupňů: proportional = metoda úměrnosti (výchozí), developed = metoda rozvinutí',
  ),
  landingDepth: S.number('hloubka mezipodesty v rovném lomu (mm), výchozí = šířka ramene', { minimum: 0 }),
  baseOffset: S.number('posun spodku od podlaží (mm), výchozí 0'),
  height: {
    oneOf: [
      S.number('pevná výška schodiště (mm)', { exclusiveMinimum: 0, maximum: 30000 }),
      { type: 'null' },
    ],
    description: 'pevná výška (mm); null = do podlaží nad (výchozí, mění se s podlažím)',
  },
  topStoreys: S.number('vršek = podlaží + N (výchozí 1)', { minimum: 1 }),
  topOffset: S.number('posun vršku od podlaží nad (mm), výchozí 0'),
  railings: S.enumOf(
    STAIR_RAILINGS,
    'zábradlí po nakreslení: none / left / right / both (railing.createOnStair)',
  ),
  status: S.enumOf(STATUSES, 'stav: existing / demolished / new'),
  supports: {
    type: 'array',
    description:
      'podpory – sloupky pod podestou / ramenem (díly schodiště); jeden sloupek: stair.addSupport / ' +
      'updateSupport / deleteSupport',
    items: S.object(
      {
        point: S.point,
        beamTypeId: { oneOf: [S.id, { type: 'null' }], description: 'profil (beamType.list); null = jekl' },
        bottomOffset: S.number('spodek pod úrovní nástupu (mm)'),
        footing: { type: 'boolean', description: 'betonová patka pod sloupkem' },
      },
      ['point'],
    ),
  },
  startFooting: {
    oneOf: [
      S.object(
        {
          length: S.number('délka napříč ramenem, podél nástupní hrany (mm)', { exclusiveMinimum: 0 }),
          width: S.number('šířka ve směru výstupu (mm); začíná 100 mm před první podstupnicí', {
            exclusiveMinimum: 0,
          }),
          height: S.number('výška bloku pod nástupem (mm)', { exclusiveMinimum: 0 }),
        },
        ['length', 'width', 'height'],
      ),
      { type: 'null' },
    ],
    description: 'patka pod nástupem (betonový blok, horní líc = nástup); null = stojí na podlaze',
  },
};

/** Podpory z parametrů (chybějící hodnoty výchozí). */
export const supportsFrom = (list: StairSupport[]): StairSupport[] =>
  list.map((x) => ({
    point: { x: x.point.x, y: x.point.y },
    beamTypeId: x.beamTypeId ?? null,
    bottomOffset: x.bottomOffset ?? 0,
    footing: x.footing ?? false,
  }));

export const stairOf = (m: Model, id: Id): Stair =>
  m.stairs?.[id] ?? fail('not-found', `Schodiště ${id} neexistuje`);

/** Vazba výšky z polí (chybějící hodnoty z dosavadní vazby). */
export function heightFrom(storeyId: Id, p: StairFields, prev?: HeightBinding): HeightBinding {
  const baseOffset = p.baseOffset ?? prev?.baseOffset ?? 0;
  const old = prev?.top;
  if (p.height !== undefined && p.height !== null)
    return { baseStoreyId: storeyId, baseOffset, top: { kind: 'height', value: p.height } };
  const keepFixed = p.height === undefined && old?.kind === 'height' && p.topStoreys === undefined;
  if (keepFixed) return { baseStoreyId: storeyId, baseOffset, top: old };
  const storeys = p.topStoreys ?? (old?.kind === 'storey' ? old.storeys : 1);
  const offset = p.topOffset ?? (old?.kind === 'storey' ? old.offset : 0);
  return { baseStoreyId: storeyId, baseOffset, top: { kind: 'storey', storeys, offset } };
}

/** Zalomení musí odpovídat vnitřním bodům čáry. */
export function checkCorners(s: Pick<Stair, 'corners' | 'points'>): void {
  if (s.corners.length !== Math.max(0, s.points.length - 2))
    fail('invalid-params', `corners: má mít ${Math.max(0, s.points.length - 2)} položek (vnitřní body čáry)`);
}

/** Zkontroluje schodiště proti projektu; chyba = fail (příkaz se odmítne). */
export function checkStair(m: Model, s: Stair): Stair {
  checkCorners(s);
  for (const x of s.supports)
    if (x.beamTypeId && !m.beamTypes[x.beamTypeId])
      fail('not-found', `Typ profilu ${x.beamTypeId} neexistuje`);
  if (s.wallId && m.elements[s.wallId]?.category !== 'wall')
    fail('not-found', `Stěna ${s.wallId} neexistuje`);
  const he = heightError(m, s.height);
  if (he) fail('invalid', he);
  const g = stairGeometry(m, s);
  if (typeof g === 'string') fail('invalid', g);
  return s;
}

/** Výchozí zalomení pro body čáry (dosavadní hodnoty zůstanou). */
export const cornersFor = (pts: readonly Vec2[], given?: StairCorner[], prev: readonly StairCorner[] = []) =>
  given ?? Array.from({ length: Math.max(0, pts.length - 2) }, (_, i) => prev[i] ?? 'landing');
