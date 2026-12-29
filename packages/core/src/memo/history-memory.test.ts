// Historie Zpět drží až 200 modelů. Mezipaměť podle modelu bez omezení by s nimi držela i výsledky všech – ukázka
// 3d-na-vykrese tak s každým krokem rostla o 8 MB. Výsledky smí zůstat jen u posledních modelů.
import { describe, expect, it } from 'vitest';
import { cabinetSolids } from '../cabinet/solids.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import { roomTiling } from '../covering/tiles.ts';
import { sequentialIds } from '../ids/index.ts';
import { placedMesh } from '../item/mesh-place.ts';
import type { MeshPlacement, TriMesh } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { sectionFurniture } from '../section/furniture.ts';
import { visibleWalls } from '../view/visible-walls.ts';
import { withoutWalls } from '../wall-front/without.ts';

const base = buildSample(findSample('koupelna') as Sample, sequentialIds());
const first = <T>(all: Readonly<Record<string, T>> | undefined): T => Object.values(all ?? {})[0]!;

const CASES: readonly (readonly [string, (m: Model) => unknown])[] = [
  ['nábytek v řezu', (m) => sectionFurniture(m, first(base.sections))],
  ['tělesa skříně', (m) => cabinetSolids(m, first(base.cabinets))],
  ['plochy místnosti', (m) => roomSurfaces(m, first(base.rooms))],
  ['spárořez místnosti', (m) => roomTiling(m, first(base.rooms))],
  ['stavba bez předstěny', (m) => withoutWalls(m, [first(base.elements).id])],
  ['viditelné stěny', (m) => visibleWalls(m, first(base.views))],
];

describe('základy 35: výsledky starých kroků nezůstávají v paměti', () => {
  it.each(CASES)('základy 35: %s – drží se jen u posledních modelů', (_, take) => {
    const history = Array.from({ length: 60 }, () => ({ ...base, rooms: { ...base.rooms } }));
    const made = history.map(take);
    // Poslední model se znovu nepočítá, nejstarší ano (jeho výsledek paměť pustila).
    expect(take(history[59]!)).toBe(made[59]);
    expect(take(history[0]!)).not.toBe(made[0]);
  });

  it('základy 35: nábytek v řezu – posun obvodové stěny mění čáry pohledů, staré pohledy se nedrží', () => {
    const history = Array.from({ length: 20 }, () => ({ ...first(base.sections) }));
    const made = history.map((s) => sectionFurniture(base, s));
    expect(sectionFurniture(base, history[19]!)).toBe(made[19]);
    expect(sectionFurniture(base, history[0]!)).not.toBe(made[0]);
  });

  it('základy 35: tělesa předmětů – po posunech stěny se drží jen poslední polohy', () => {
    const points = Array.from({ length: 2000 }, (_, i) => ({ x: i, y: 0, z: 0 }));
    const local: TriMesh = { points, triangles: [], edges: [] };
    const at = (n: number): MeshPlacement => ({
      key: `posun ${n}`,
      point: (q) => ({ ...q, y: q.y + n }),
      dir: (v) => v,
      mirror: false,
    });
    const made = Array.from({ length: 150 }, (_, n) => placedMesh(local, at(n)));
    expect(placedMesh(local, at(149))).toBe(made[149]);
    expect(placedMesh(local, at(0))).not.toBe(made[0]);
  });
});
