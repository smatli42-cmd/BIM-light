// Zábradlí typu na vzorovém rameni schodiště pro Editor typů (docs/maketa-editor-typu-ostatni.md 2.5): schodiště
// i zábradlí se postaví jednou z příkazů a typ se do kopie jen vloží, takže sloupky na stupních, výplň i přesahy
// počítá stejná funkce jako výkres a 3D (základ 4).
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { allRailings, railingGeometry } from '../railing/geometry.ts';
import type { RailingParts } from '../railing/parts.ts';
import type { RailingType } from '../railing/types.ts';
import { buildSample } from '../samples/build.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { only } from './models.ts';

const TREAD = 290;
const RISER = 170;
/** Výška madla na rameni ve vzoru (ČSN 74 3305 do 3 m volné hloubky). */
const HEIGHT = 900;
const ID_PREFIX = 0xa9;

export interface RailingStairCut {
  /** Zábradlí v souřadnicích ramene: x ve směru výstupu, z nahoru. */
  readonly parts: RailingParts;
  readonly height: number;
  readonly tread: number;
  readonly riser: number;
  readonly treads: number;
}

const built = new Map<number, Model>();

/** Rovné rameno s daným počtem nášlapů a zábradlím po levé straně. */
function stairModel(treads: number): Model {
  let m = built.get(treads);
  if (!m) {
    const sample = {
      ...{ key: `railing-${treads}`, title: '', description: '', kind: 'scena' as const, date: '' },
      build: (c: Parameters<Parameters<typeof buildSample>[0]['build']>[0]) => {
        const [stairId = ''] = c.run('stair.create', {
          storeyId: c.storeyId,
          points: [vec(0, 0), vec(treads * TREAD, 0)],
          width: 1000,
          height: (treads + 1) * RISER,
        });
        c.run('railing.createOnStair', { stairId, side: 'left', height: HEIGHT });
      },
    };
    built.set(treads, (m = buildSample(sample, sequentialIds(ID_PREFIX))));
  }
  return m;
}

/** Tolik stupňů, aby na vzoru byly aspoň dvě pole a poslední sloupek vyšel do rozteče (5 až 7). */
export function sampleTreads(spacing: number): number {
  const every = Math.max(1, Math.floor(spacing / Math.hypot(TREAD, RISER) + 1e-9));
  return every <= 2 ? 5 : every === 3 ? 7 : Math.min(7, every + 1);
}

/** Zábradlí typu `t` na vzorovém rameni. */
export function railingStairCut(t: RailingType): RailingStairCut {
  const m = stairModel(sampleTreads(t.posts.spacing));
  const r = only(allRailings(m), 'zábradlí');
  const g = railingGeometry({ ...m, railingTypes: { ...m.railingTypes, [t.id]: t } }, { ...r, typeId: t.id });
  const stair = stairGeometry(m, only(allStairs(m), 'schodiště'));
  if (typeof g === 'string' || typeof stair === 'string')
    throw new Error('Náhled typu: zábradlí nejde spočítat');
  const run = only(stair.layout.runs, 'rameno');
  return { parts: g.parts, height: g.height, tread: run.going, riser: run.rise, treads: run.treads };
}
