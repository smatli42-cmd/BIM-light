// Ruční dělicí čáry spádu (STAV-plocha-strecha P3, bod 8; Revit Add Split Line, ale zadané spádem): úžlabí,
// kontraspád a hřbet (rozháněcí klín) uložené ve spádu desky. Plochy, hřbety a šipky se přepočtou samy.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { putElements } from '../../model/update.ts';
import { pointInPolygon } from '../../selection/pick.ts';
import {
  DEFAULT_DRAINAGE_SLOPE,
  DRAINAGE_LINE_KINDS,
  type DrainageLine,
  type DrainageLineKind,
} from '../../flat-roof/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { roofSlabOf } from './shared.ts';

/** Nejvyšší spád čáry (%): rozháněcí klíny do 20 % (Sika, návrh 2.2). */
export const MAX_LINE_SLOPE = 20;

export interface AddDrainageLineParams {
  slabId: Id;
  kind: DrainageLineKind;
  a: Vec2;
  b: Vec2;
  slope?: number;
}

export const slabAddDrainageLine = defineCommand<AddDrainageLineParams>({
  name: 'slab.addDrainageLine',
  label: 'Dělicí čára spádu',
  description:
    'Přidá do spádu ploché střechy ruční dělicí čáru a → b (mm, oba body v desce): valley = úžlabí (voda ' +
    'z boků stéká k čáře a po ní k nižšímu konci; slope = spád podél čáry v %, výchozí hlavní spád / √2), ' +
    'counter = kontraspád podél překážky (atika, prostup; počítá se jako úžlabí), ridge = hřbet / rozháněcí ' +
    'klín za prostupem (vodorovný, slope = spád boků v %, výchozí 10). Deska bez spádu dostane spád k vpustem ' +
    '2 %.',
  group: 'Plochá střecha',
  params: S.object(
    {
      slabId: S.id,
      kind: S.enumOf(DRAINAGE_LINE_KINDS, 'valley = úžlabí, counter = kontraspád, ridge = hřbet'),
      a: S.point,
      b: S.point,
      slope: S.number('spád v %', { exclusiveMinimum: 0, maximum: MAX_LINE_SLOPE }),
    },
    ['slabId', 'kind', 'a', 'b'],
  ),
  run(model, p) {
    const s = roofSlabOf(model, p.slabId);
    if (![p.a, p.b].every((q) => pointInPolygon(q, s.outline)))
      fail('invalid', 'Dělicí čára musí ležet v desce');
    if (Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y) < 100) fail('invalid', 'Dělicí čára je kratší než 100 mm');
    const d = s.drainage ?? { mode: 'drains' as const, slope: DEFAULT_DRAINAGE_SLOPE };
    const line: DrainageLine = {
      kind: p.kind,
      a: p.a,
      b: p.b,
      ...(p.slope !== undefined && { slope: p.slope }),
    };
    const lines = [...(d.lines ?? []), line];
    return { model: putElements(model, [{ ...s, drainage: { ...d, lines } }]) };
  },
});

export const slabRemoveDrainageLine = defineCommand<{ slabId: Id; index: number }>({
  name: 'slab.removeDrainageLine',
  label: 'Smazat dělicí čáru',
  description: 'Smaže dělicí čáru spádu ploché střechy podle indexu (pořadí v slab.drainage › lines).',
  group: 'Plochá střecha',
  params: S.object({ slabId: S.id, index: { type: 'integer', minimum: 0 } }, ['slabId', 'index']),
  run(model, p) {
    const s = roofSlabOf(model, p.slabId);
    const lines = s.drainage?.lines ?? [];
    if (!lines[p.index]) fail('not-found', `Deska nemá dělicí čáru ${p.index}`);
    const next = lines.filter((_, i) => i !== p.index);
    const { lines: _l, ...rest } = s.drainage ?? { mode: 'drains' as const, slope: DEFAULT_DRAINAGE_SLOPE };
    const drainage = next.length ? { ...rest, lines: next } : rest;
    return { model: putElements(model, [{ ...s, drainage }]) };
  },
});
