// Hlídač vstupů přírůstkové scény: co scéna o závislostech výpočtů tvrdí, opravdu platí (jinak by změna zůstala
// ve 3D neviditelná).
import { describe, expect, it } from 'vitest';
import { allSlabs, allWalls, buildSample, findSample, sequentialIds, type Model } from '@bim-light/core';
import { kindsScene } from '../../../../packages/core/src/testing/kinds-scene.ts';
import { firstView3d } from '../testing/scene-3d.ts';
import { FaceScene } from './scene-faces.ts';
import {
  builtInputs,
  FIXED_KINDS,
  FREE_KINDS,
  NOT_BUILT,
  roomSheets,
  sameRefs,
  slabParts,
  trackModel,
  unbuiltParts,
  wallParts,
} from '@bim-light/core/solids-3d';
import { roomJoints } from './joint-lines.ts';
import { modelSolids } from './scene-model.ts';

const models: [string, () => Model][] = [
  ['od každého druhu kus', () => kindsScene().model],
  ...[
    'povrchove-srafy',
    'povrchy',
    'skryti-pohled',
    'krov',
    'atika',
    'plocha-strecha',
    'strop-strecha',
    'vikyr',
    'podhled-bok-vikyre',
    'presah-strechy',
    'stresni-okna',
    'zaklady-patky',
  ].map((key): [string, () => Model] => [
    key,
    () => {
      const s = findSample(key);
      if (!s) throw new Error(`Ukázka ${key} chybí`);
      return buildSample(s, sequentialIds());
    },
  ]),
];

/** Části modelu, které výpočet přečetl. */
function partsRead(m: Model, compute: (m: Model) => unknown): Set<string> {
  const { model, reads } = trackModel(m);
  compute(model);
  return new Set([...reads.keys()].map((k) => k.split('/')[0] as string));
}

describe.each(models)('fronta 55-1: vstupy scény – %s', (_, make) => {
  it('stěny, desky a plochy místností nečtou části, jejichž změnu scéna přeskočí', () => {
    const m = make();
    const view = firstView3d(m);
    const built = partsRead(m, (t) => [
      allWalls(t).map((w) => wallParts(t, view, w)),
      allSlabs(t).map((d) => slabParts(t, view, d)),
    ]);
    expect(unbuiltParts(m).filter((p) => built.has(p))).toEqual([]);
    const rooms = partsRead(m, (t) =>
      Object.values(t.rooms).map((r) => [roomSheets(t, view, r), roomJoints(t, view, r)]),
    );
    expect(NOT_BUILT.filter((p) => rooms.has(p))).toEqual([]);
    const faces = partsRead(m, (t) => new FaceScene().content(t, view, modelSolids(m, view), () => []));
    expect(NOT_BUILT.filter((p) => faces.has(p))).toEqual([]);
  });

  it('druhy hledají výčtem jen uvedené prvky: výsledek je stejný jako se všemi', () => {
    const m = make();
    const view = firstView3d(m);
    for (const k of [...FIXED_KINDS, ...FREE_KINDS])
      for (const el of k.shown(m, view))
        expect(k.build(trackModel(m, k.seen).model, view, el, false), k.kind).toEqual(
          k.build(m, view, el, false),
        );
  });
});

it('navrh-zaklady Z2/6: změna patky schodiště obnoví ve 3D desku, změna schodiště bez patky ne', () => {
  const m = buildSample(findSample('zaklady-patky')!, sequentialIds());
  const [stair] = Object.values(m.stairs);
  const inputs = (patch: object) =>
    builtInputs({ ...m, stairs: { ...m.stairs, [stair!.id]: { ...stair!, ...patch } } }, NOT_BUILT);
  expect(sameRefs(builtInputs(m, NOT_BUILT), inputs({ name: 'jiné' }))).toBe(true);
  const startFooting = { ...stair!.startFooting!, width: 900 };
  expect(sameRefs(builtInputs(m, NOT_BUILT), inputs({ startFooting }))).toBe(false);
});
