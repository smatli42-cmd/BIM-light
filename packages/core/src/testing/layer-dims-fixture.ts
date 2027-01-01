// Vymyšlené podkroví pro kóty v řezu na vrstvy: zateplená stěna, podlaha ve vrstvách, sedlová střecha 40° a řez napříč.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofLayers } from '../roof/queries.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import type { WallLayer } from '../wall-type/types.ts';
import { fixture, type Fixture } from './fixture.ts';

export interface RoofFixture extends Fixture {
  readonly roof: Id;
  readonly roofType: Id;
  readonly wallId: Id;
  readonly wallType: Id;
  readonly slab: Id;
  /** Řez napříč hřebenem. */
  readonly sec: Id;
  /** Pohled na štít. */
  readonly gable: Id;
}

/** Vrstvy skladby prvku tak, jak jsou v datech (stěna od referenčního líce, deska a střecha odspodu). */
export function layerCompositionOf(m: Model, id: Id): readonly WallLayer[] {
  const el = m.elements[id];
  if (el?.category === 'slab') return slabLayers(m, el);
  if (el?.category === 'roof') return roofLayers(m, el);
  return (el?.category === 'wall' && m.wallTypes[el.typeId]?.bands[0]?.layers) || [];
}

export function roofFixture(): RoofFixture {
  const f = fixture();
  const v = (x: number, y: number) => ({ x, y });
  const wallType = f.type('Obvodová zateplená 465');
  const roofType = Object.values(f.model.roofTypes).find(
    (t) => t.name === 'Šikmá střecha, pálená krytina',
  )?.id;
  const height = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 800 } };
  const wall = f.line(v(10000, 0), v(0, 0), { typeId: wallType, height });
  f.line(v(0, 8000), v(10000, 8000), { typeId: wallType, height });
  const floor = Object.values(f.model.slabTypes).find(
    (t) => (f.model.compositions[t.compositionId]?.layers.length ?? 0) > 2,
  );
  const [slab = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: floor?.id, topOffset: 0 },
    rect: { a: v(1000, 1000), b: v(9000, 7000) },
  });
  const [roof = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: roofType, shape: 'gable', slope: 40, refOffset: 800 },
    rect: { a: v(0, 0), b: v(10000, 8000) },
  });
  const styleId = f.style('Projekt');
  const [sec = ''] = f.run('section.create', { start: v(5000, -2000), end: v(5000, 10000), styleId });
  const gable = Object.values(f.model.sections).find(
    (s) => s.kind === 'elevation' && /Východní/.test(s.name),
  )?.id;
  return Object.assign(f, {
    ...{ roof, roofType: roofType ?? '', wallId: wall, wallType, slab, sec, gable: gable ?? '' },
  });
}
