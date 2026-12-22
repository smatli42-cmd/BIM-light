// Střecha domu s podkrovím: sedlová 40° s pálenou krytinou a přesahy, hambalkový krov z generátoru (krokve,
// pozednice, kleštiny ve stropě podkroví), zdi a příčky ke střeše, strop podkroví napojený na šikminu a
// střešní okna. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Wall } from '../wall/types.ts';
import { allWalls } from '../wall/queries.ts';
import { FLAT, H, LOFT, LOFT_X, ROOF, STAIR, storey, W } from './loft-house-plan.ts';
import type { SampleContext } from './types.ts';

const isKnee = (w: Wall) =>
  w.path.start.y === w.path.end.y &&
  [0, H].includes(w.path.start.y) &&
  w.path.start.x * w.path.end.x === 0 &&
  Math.abs(w.path.start.x - w.path.end.x) === W;

export function loftRoof(c: SampleContext): Id {
  const up = storey(c, LOFT);
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id;
  const e = ROOF.edge;
  const eave = { kind: 'slope', slope: ROOF.slope, overhang: 650 };
  const gable = { kind: 'gable', slope: ROOF.slope, overhang: 450 };
  const [roofId = ''] = c.run('roof.create', {
    ...{ storeyId: up, typeId, refOffset: ROOF.refOffset, edges: [eave, gable, eave, gable] },
    outline: [vec(-e, -e), vec(W + e, -e), vec(W + e, H + e), vec(-e, H + e)],
  });
  kneeWalls(c, up);
  const slabId = plasterCeiling(c, up);
  const walls = allWalls(c.model).filter((w) => w.storeyId === up && !isKnee(w));
  const inside = (y: number) => y > FLAT[0] - 1 && y < FLAT[1] + 1;
  const flat = walls.filter((w) => inside(w.path.start.y) && inside(w.path.end.y)).map((w) => w.id);
  c.run('wall.attachTop', { wallIds: flat, slabId });
  c.run('wall.attachRoof', { wallIds: walls.map((w) => w.id).filter((id) => !flat.includes(id)), roofId });
  c.run('roofFrame.create', {
    ...{ roofId, spacing: 980, gableRafters: false, wallplates: true, ridgePurlin: false },
    ...{ collars: true, collarKind: 'pair', collarHeight: ROOF.ceiling + 14 + 90 },
  });
  trimFrame(c);
  return roofId;
}

/** Nadezdívka končí pevně pod pozednicí (140); mezeru k šikmině zevnitř zavře předstěna. */
function kneeWalls(c: SampleContext, storeyId: Id) {
  const knee = allWalls(c.model)
    .filter((w) => w.storeyId === storeyId && isKnee(w))
    .map((w) => w.id);
  const height = { baseOffset: 0, top: { kind: 'height', value: ROOF.refOffset - 140 } };
  c.run('wall.setHeight', { wallIds: knee, height });
  const byName = (name: string) => Object.values(c.model.materials).find((m) => m.name === name)?.id;
  const [typeId] = c.run('wallType.create', {
    name: 'SDK předstěna 75',
    layers: [
      { materialId: byName('Minerální vata'), thickness: 62.5, function: 'core' },
      { materialId: byName('Sádrokarton'), thickness: 12.5, function: 'finish' },
    ],
    properties: { function: 'partition', loadBearing: false, isExternal: false },
  });
  // Nad schodištěm visí předstěna jen nad madlem nástupního ramene (spodek 900 nad podlahou podkroví).
  const lining = (y: number, x0: number, x1: number, baseOffset = 0) =>
    c.run('wall.create', {
      ...{ storeyId, typeId, side: y === 0 ? 'left' : 'right', autoConnect: true },
      path: { kind: 'line', start: vec(x0, y), end: vec(x1, y) },
      height: { baseStoreyId: storeyId, baseOffset, top: { kind: 'height', value: 1400 } },
    });
  lining(0, 0, LOFT_X.bedroom[0]);
  lining(0, LOFT_X.bedroom[1], LOFT_X.child[0]);
  lining(0, LOFT_X.child[1], W);
  lining(H, 0, LOFT_X.bath[0]);
  lining(H, LOFT_X.bath[1], STAIR.start, 900);
  lining(H, STAIR.start, LOFT_X.closet[0]);
  lining(H, LOFT_X.closet[1], W);
}

/** Krov má kleštiny jen mezi štíty: na přesahu a ve štítové zdi se vynechají (i krajní krokve přesahu). */
function trimFrame(c: SampleContext) {
  const out = Object.values(c.model.elements).filter((e) => {
    if (e.category !== 'beam') return false;
    const x = (e.start.x + e.end.x) / 2;
    if (e.role === 'collar') return x < 0 || x > W;
    return e.role === 'rafter' && (x < -ROOF.edge || x > W + ROOF.edge);
  });
  c.run('selection.delete', { beamIds: out.map((e) => e.id) });
}

/**
 * Rovný podhled SDK pod kleštinami, 2 550 nad podlahou. Zateplená skladba střechy jde až do hřebene, podhled se
 * jí jen dotýká (napojení slab.joinRoof tu nejde: štítová zeď by nad stropem nedošla ke střeše).
 */
function plasterCeiling(c: SampleContext, storeyId: Id): Id | undefined {
  const source = Object.values(c.model.slabTypes).find((t) => t.slabFunction === 'ceiling');
  const [typeId] = c.run('slabType.duplicate', {
    ...{ typeId: source?.id, name: 'Podhled SDK pod kleštinami', ownComposition: true },
  });
  c.run('slabType.removeLayer', { typeId, layerIndex: 2 });
  return c.run('slab.create', {
    ...{ storeyId, typeId, topOffset: ROOF.ceiling + 14 },
    rect: { a: vec(0, FLAT[0] + 17), b: vec(W, FLAT[1] - 17) },
  })[0];
}
