// Příkazy: tloušťka stěny (katalog kreslení, část 6) a referenční čára (část 6.3).
import { offsetPath } from '../../geometry/index.ts';
import { REFERENCE_LINES } from '../../wall/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { bandThickness, DEFAULT_CUT_HEIGHT } from '../../wall/layers.ts';
import { wallSection } from '../../wall/queries.ts';
import { slantedLine } from '../../wall/taper.ts';
import type { ReferenceLine, WallType } from '../../wall/types.ts';
import { mainBandOf } from '../../wall-type/bands.ts';
import { bandWithDelta, sameComposition, sameWraps, typeHasCore } from '../../wall-type/composition.ts';
import { freeTypeName, putValidType } from '../wall-type/shared.ts';
import { wallOf, wallTypeOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { idList, turnable, WALL_IDS } from './shared.ts';

/** Existující typ se stejnou skladbou, nebo nový (katalog kreslení 6; mění se jádro). */
function typeForThickness(model: Model, type: WallType, thickness: number, newId: () => Id) {
  const delta = thickness - bandThickness(mainBandOf(type));
  if (Math.abs(delta) < 0.001) return { type, isNew: false };
  const bands = type.bands.map((b) => bandWithDelta(b, delta));
  if (bands.some((b) => b.layers.some((l) => l.thickness <= 0)))
    fail('invalid', 'Jádro by mělo nulovou tloušťku');
  const existing = Object.values(model.wallTypes).find(
    (t) => sameComposition(t.bands, bands) && sameWraps(t, type),
  );
  if (existing) return { type: existing, isNew: false };
  const base = type.name.replace(/\s+\d+(\s*mm)?$/, '');
  const name = freeTypeName(model, `${base} ${thickness}`);
  const { source: _s, ...rest } = type;
  return {
    type: { ...rest, id: newId(), name, mark: '', bands },
    isNew: true,
  };
}

const ONE = { ...S.id, description: 'jedna stěna (starší zápis; víc stěn zadej ve wallIds)' };

export const wallSetThickness = defineCommand<{ wallIds?: Id[]; wallId?: Id; thickness: number }>({
  name: 'wall.setThickness',
  label: 'Tloušťka stěny',
  description:
    'Změní tloušťku stěn (wallIds; jedna stěna i wallId): každé přiřadí existující typ se stejnou skladbou, ' +
    'nebo vytvoří nový. Mění se jádro (nejtlustší vrstva jádra, bez jádra nejtlustší vrstva), povrchové ' +
    'vrstvy zůstanou; u typu s výškovými pásy je to tloušťka hlavního pásu, ostatní se změní o stejný rozdíl; referenční čára zůstane na místě. Všechno, nebo nic – jeden krok Zpět.',
  group: 'Stěna',
  params: S.object({ wallIds: WALL_IDS, wallId: ONE, thickness: S.number('mm', { exclusiveMinimum: 0 }) }, [
    'thickness',
  ]),
  run(model, p, ctx) {
    let m = model;
    const created: Id[] = [];
    const notes: string[] = [];
    for (const id of idList(p.wallIds, p.wallId, 'wallIds (stěny)')) {
      const w = wallOf(m, id);
      if (w.taper)
        fail(
          'invalid',
          'Lichoběžníková stěna má tloušťku zadanou na obou koncích; změň ji tam (wall.setTaper)',
        );
      const { type, isNew } = typeForThickness(m, wallTypeOf(m, w.typeId), p.thickness, ctx.newId);
      if (isNew) {
        created.push(type.id);
        notes.push(`Vznikl nový typ stěny „${type.name}“`);
      }
      m = putElements(isNew ? putValidType(m, type) : m, [{ ...w, typeId: type.id }]);
    }
    return { model: m, created, ...(notes.length && { notes }) };
  },
});

export const wallSetReferenceLine = defineCommand<{
  wallIds?: Id[];
  wallId?: Id;
  referenceLine: ReferenceLine;
}>({
  name: 'wall.setReferenceLine',
  label: 'Referenční čára',
  description:
    'Přepne referenční čáru stěn (wallIds; jedna stěna i wallId): líc u první vrstvy / osa / protilehlý ' +
    'líc / líc jádra. Stěny zůstanou na místě, změní se jen vztažná čára. Všechno, nebo nic – jeden krok Zpět.',
  group: 'Stěna',
  params: S.object(
    {
      wallIds: WALL_IDS,
      wallId: ONE,
      referenceLine: S.enumOf(
        REFERENCE_LINES,
        'referenční čára (face = líc u první vrstvy, opp-face = protilehlý líc)',
      ),
    },
    ['referenceLine'],
  ),
  run(model, p) {
    const { ids, notes } = turnable(model, idList(p.wallIds, p.wallId, 'wallIds (stěny)'));
    const walls = ids.map((id) => {
      const w = wallOf(model, id);
      if (p.referenceLine === 'core-face' && !typeHasCore(wallTypeOf(model, w.typeId)))
        fail('invalid', 'Typ stěny nemá jádro, „líc jádra“ nejde zvolit');
      const next = { ...w, referenceLine: p.referenceLine };
      // Lichoběžníková stěna má na každém konci jinou tloušťku, posun čáry se proto liší.
      const shift = (u: 0 | 1) =>
        wallSection(model, w, DEFAULT_CUT_HEIGHT, u).faces.ref -
        wallSection(model, next, DEFAULT_CUT_HEIGHT, u).faces.ref;
      const path = w.taper ? slantedLine(w.path, shift(0), shift(1)) : offsetPath(w.path, shift(0));
      return { ...next, path };
    });
    return { model: putElements(model, walls), notes };
  },
});
