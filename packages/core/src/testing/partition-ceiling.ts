// Příčka, která sahá do stropu podkroví ze sádrokartonu a vaty (nález z praxe 31. 12. 2026). Čísla jsou vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Slab } from '../slab/types.ts';
import { fixture } from './fixture.ts';

export const PARTITION = {
  bottom: 3020,
  board: 13,
  wool: 350,
  /** Výška příčky a její osa napříč domem. */
  height: 3150,
  x: 4000,
  length: 6000,
} as const;

/** Strop samotný, napojený na šikmou střechu, nebo s kaslíkem na trám kolmo k příčce. */
export type CeilingCase = 'plain' | 'joined' | 'box';

/** Dům 9 × 6 m se stropem přes dvě místnosti; `height` null = bez příčky. */
export function partitionCeiling(how: CeilingCase, height: number | null = PARTITION.height) {
  const f = fixture();
  const { storeyId } = f;
  const { bottom, board, wool, x, length } = PARTITION;
  const comp = f.model.slabTypes['slab-type-ceiling-attic']?.compositionId ?? '';
  const layers = f.model.compositions[comp]?.layers ?? [];
  const [boardId, woolId] = [layers[0]?.materialId ?? '', layers[2]?.materialId ?? ''];
  const [typeId = ''] = f.run('slabType.create', {
    slabFunction: 'ceiling',
    layers: [
      { materialId: boardId, thickness: board, function: 'finish' },
      { materialId: woolId, thickness: wool, function: 'core' },
    ],
  });
  const [slabId = ''] = f.run('slab.create', {
    ...{ storeyId, typeId, slabFunction: 'ceiling', topOffset: bottom + board + wool },
    rect: { a: vec(0, 0), b: vec(9000, length) },
  });
  if (how === 'joined') {
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 30, refOffset: 2300 },
      rect: { a: vec(0, -1000), b: vec(9000, length + 1000) },
    });
    f.run('slab.joinRoof', { slabId, roofId });
  }
  if (how === 'box') {
    const [beamType] = f.run('beamType.create', { name: 'T', width: 150, height: 200 });
    const [beamId] = f.run('beam.create', {
      ...{ storeyId, role: 'beam', typeId: beamType, vAlign: 'bottom' },
      ...{ start: { x: 0, y: 4500, z: 2960 }, end: { x: 9000, y: 4500, z: 2960 } },
    });
    f.run('beamBox.create', { beamIds: [beamId] });
  }
  const tall = (value: number) => ({
    ...{ baseStoreyId: storeyId, baseOffset: 0 },
    top: { kind: 'height', value },
  });
  const wallId =
    height === null
      ? ''
      : f.line(vec(x, 0), vec(x, length), { typeId: f.type('Příčka 125'), height: tall(height) });
  return { f, slabId, wallId, boardId, woolId, tall, slab: () => f.model.elements[slabId] as Slab };
}
