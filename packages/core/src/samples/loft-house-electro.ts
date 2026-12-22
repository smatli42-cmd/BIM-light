// Elektro domu s podkrovím: svítidla, vypínače, zásuvky, datové body, hlásiče a rozvaděč. Prvek na stěně se
// zadává bodem u jejího líce (jde pak se stěnou), na stropě bodem v místnosti. Vidět ve stylu Elektro.
import { electroTypeId } from '../electro/library.ts';
import type { Id } from '../ids/index.ts';
import { at, LOFT, LOFT_X, LOFT_Y, storey, W, wallAt, X, Y } from './loft-house-plan.ts';
import type { SampleContext } from './types.ts';

type Point = readonly [number, number];
/** Prvek na stěně: typ, bod na líci, posun do místnosti [x, y], označení. */
type OnWall = readonly [type: string, face: Point, inside: Point, mark?: string];
type OnCeiling = readonly [type: string, point: Point, mark?: string];

const E: Point = [5, 0];
const V: Point = [-5, 0];
const N: Point = [0, 5];
const S: Point = [0, -5];
const [SOUTH, NORTH] = Y.bearing;

const GROUND_WALL: readonly OnWall[] = [
  ['switch6', [4950, SOUTH], S, 'S6a'],
  ['switch6', [3650, SOUTH], S, 'S6a'],
  ['socket2', [X.living[0], 3150], V, 'Z1'],
  ['tv', [X.living[0], 1000], V, 'T1'],
  ['socket-data', [X.living[0], 750], V, 'Z1, D1'],
  ['socket2', [0, 700], E, 'Z1'],
  ['socket2', [2550, 0], N, 'Z1'],
  ['socket2-1150', [800, 7900], S, 'Z2'],
  ['socket2-1150', [2650, 7900], S, 'Z2'],
  ['outlet3f', [0, 6600], E, 'Z3'],
  ['switch1', [3300, 5000], V, 'S1b'],
  ['switch6', [4950, NORTH], N, 'S6c'],
  ['switch6', [X.hall[0], 6350], V, 'S6c'],
  ['switch1', [X.hall[1], 6420], E, 'S1d'],
  ['board-main', [9900, SOUTH], S, 'RH'],
  ['switch1', [X.living[1], 3300], E, 'S1e'],
  ['socket-data', [7600, 0], N, 'Z4, D1'],
  ['socket2', [W, 2550], V, 'Z4'],
  ['switch1', [8500, SOUTH], S, 'S1f'],
  ['socket', [10200, Y.study[1]], N, 'Z5'],
  ['outlet3f', [9000, Y.study[1]], N, 'Z6'],
  ['switch1', [X.hall[0], 5850], V, 'S1g'],
  ['fan', [W, 5350], V],
];
const GROUND_CEILING: readonly OnCeiling[] = [
  ['lamp-pendant', [1300, 2300], 'S6a'],
  ['lamp', [4250, 2100], 'S6a'],
  ['lamp', [1950, 6500], 'S1b'],
  ['lamp', [4350, 5250], 'S6c'],
  ['lamp', [7500, 5700], 'S6c'],
  ['lamp-surface', [9080, 6580], 'S1d'],
  ['lamp', [8300, 1500], 'S1e'],
  ['lamp-surface', [10100, 3800], 'S1f'],
  ['lamp-surface', [9600, 4740], 'S1g'],
  ['smoke', [7100, 5200]],
  ['wifi', [5650, 5300]],
];
const [BED, HALL] = LOFT_Y;
const UPPER_WALL: readonly OnWall[] = [
  ['switch1', [3400, BED], S, 'S1h'],
  ['socket2', [LOFT_X.bedroom[0], 3400], V, 'Z7'],
  ['socket2', [LOFT_X.bedroom[0], 1000], V, 'Z7'],
  ['switch1', [5750, BED], S, 'S1i'],
  ['socket-data', [LOFT_X.bedroom[1], 1150], E, 'Z8, D1'],
  ['socket2', [LOFT_X.child[0], 3450], V, 'Z8'],
  ['switch1', [8880, BED], S, 'S1j'],
  ['socket-data', [W, 1200], V, 'Z9, D1'],
  ['socket2', [LOFT_X.child[1], 2800], E, 'Z9'],
  ['switch6', [6300, HALL], N, 'S6c'],
  ['switch1', [LOFT_X.bath[1], 5850], E, 'S1k'],
  ['switch1', [LOFT_X.closet[0], 5850], V, 'S1l'],
  ['socket', [2050, HALL], N, 'Z10'],
];
const UPPER_CEILING: readonly OnCeiling[] = [
  ['lamp', [2100, 3100], 'S1h'],
  ['lamp', [5900, 3300], 'S1i'],
  ['lamp', [9300, 3300], 'S1j'],
  ['lamp-surface', [2300, 5900], 'S1k'],
  ['lamp', [7500, 5700], 'S6c'],
  ['lamp-surface', [9600, 5900], 'S1l'],
  ['smoke', [6900, 5300]],
];

const tag = (mark?: string) => (mark ? { mark } : {});

/** Svítidlo u schodiště se spíná z obou podlaží (přepínače S6c). */
export function loftElectro(c: SampleContext) {
  const floor = (storeyId: Id, walls: readonly OnWall[], ceilings: readonly OnCeiling[]) => {
    for (const [key, [x, y], [dx, dy], mark] of walls) {
      const wallId = wallAt(c, storeyId, at(x, y));
      c.run('electro.create', {
        typeId: electroTypeId(key),
        wallId,
        point: at(x + dx, y + dy),
        ...tag(mark),
      });
    }
    for (const [key, p, mark] of ceilings)
      c.run('electro.create', { typeId: electroTypeId(key), storeyId, point: at(...p), ...tag(mark) });
  };
  floor(c.storeyId, GROUND_WALL, GROUND_CEILING);
  floor(storey(c, LOFT), UPPER_WALL, UPPER_CEILING);
}
