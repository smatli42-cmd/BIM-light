// Zařízení domu s podkrovím: vestavěné skříně, koupelny, technická místnost a volný nábytek obou podlaží.
// Kus = obdélník v půdorysu a strana čela (loft-house-place.ts); čísla jsou z rozvrhu, líce stěn z plánu.
import type { Id } from '../ids/index.ts';
import { HEAT_PUMP, SHOWER, TELEVISION, WASHER } from './loft-house-items.ts';
import { at, H, LOFT, LOFT_X, LOFT_Y, storey, W, X, Y } from './loft-house-plan.ts';
import { cabinet, item, type Face, type Rect } from './loft-house-place.ts';
import type { SampleContext } from './types.ts';

type Row = readonly [template: string, box: Rect, face: Face, params?: Record<string, unknown>];

/** Líc předstěny pod okapem (75 před zdí). */
const LINING = 75;
const NORTH = H - LINING;

const GROUND: readonly Row[] = [
  // Jídelna a obývací pokoj: stůl u oken, pohovka zády k jídelně proti televizi, volný průchod na terasu.
  ['table', [500, 1850, 2100, 2750], 'S', { chairs: 4 }],
  ['sofa', [2950, 1150, 3850, 3150], 'E'],
  ['coffeeTable', [4350, 1650, 4950, 2650], 'E'],
  ['tvStand', [X.living[0] - 400, 1350, X.living[0], 2950], 'W'],
  // Pracovna: stůl pod oknem, postel pro hosta u východní zdi.
  ['desk', [7900, 0, 9300, 700], 'N'],
  ['bed', [9750, 300, W, 2350], 'W', { mattressWidth: 900 }],
  ['wc', [9420, 5425, 9780, Y.entry[0]], 'S'],
  ['washbasin', [8590, 5625, 9190, Y.entry[0]], 'S'],
];

const UPPER: readonly Row[] = [
  ['bed', [2400, 1250, LOFT_X.bedroom[0], 3150], 'W', { mattressWidth: 1600 }],
  ['nightstand', [4100, 800, LOFT_X.bedroom[0], 1250], 'W'],
  ['nightstand', [4100, 3150, LOFT_X.bedroom[0], 3600], 'W'],
  ['dresser', [1500, LINING, 2700, LINING + 450], 'N'],
  ['desk', [5150, LINING, 6550, LINING + 700], 'N'],
  ['bed', [6650, 1200, LOFT_X.child[0], 3250], 'S', { mattressWidth: 900 }],
  ['bed', [LOFT_X.child[1], 500, 8750, 2550], 'N', { mattressWidth: 900 }],
  ['desk', [W - 700, 1600, W, 3000], 'W'],
  ['armchair', [7900, 6350, 8750, 7150], 'W'],
  ['bathtub', [0, NORTH - 750, 1700, NORTH], 'S'],
  ['wc', [LOFT_X.bath[0] - 650, 6620, LOFT_X.bath[0], 6980], 'W'],
];

/** Vestavěné skříně: zádveří, hala, pokoje a šatna (s kusem pod šikminou). */
function wardrobes(c: SampleContext, up: Id) {
  const g = c.storeyId;
  const tall = { height: 2300, plinth: 80, template: 'wardrobe', name: 'Vestavěná skříň' };
  cabinet(c, {
    ...tall,
    storeyId: g,
    box: [9450, Y.entry[1], 10650, Y.entry[1] + 600],
    face: 'N',
    mark: 'S1',
  });
  cabinet(c, {
    ...tall,
    storeyId: g,
    box: [X.kitchen[1], 4630, X.kitchen[1] + 600, 5850],
    face: 'E',
    mark: 'S2',
  });
  const north = (x0: number, x1: number, mark: string) =>
    cabinet(c, { ...tall, storeyId: up, box: [x0, LOFT_Y[0] - 600, x1, LOFT_Y[0]], face: 'S', mark });
  north(100, 1700, 'S3');
  north(1700, 3300, 'S4');
  north(5850, LOFT_X.child[0], 'S5');
  north(9000, W, 'S6');
  cabinet(c, {
    ...tall,
    storeyId: up,
    box: [W - 600, LOFT_Y[1], W, LOFT_Y[1] + 1750],
    face: 'W',
    mark: 'S7',
  });
  // Kus pod šikminou: horní hrana jde souběžně s podhledem.
  const attic = cabinet(c, {
    ...{ storeyId: up, box: [LOFT_X.closet[1], NORTH - 600, W, NORTH], face: 'S', height: 1900 },
    ...{ plinth: 80, template: 'attic', name: 'Skříň pod šikminou', mark: 'S8' },
  });
  c.run('cabinet.setSlope', { cabinetId: attic, offset: 30, cover: true });
  const shelf = { doors: 0, name: 'Knihovna' } as const;
  cabinet(c, {
    ...{ ...shelf, storeyId: g, box: [7600, Y.study[0] - 350, 9400, Y.study[0]], face: 'S', height: 2100 },
    ...{ plinth: 60, shelves: 5, mark: 'S9' },
  });
  cabinet(c, {
    ...{ ...shelf, storeyId: up, box: [7000, NORTH - 350, LOFT_X.closet[0], NORTH], face: 'S', height: 900 },
    ...{ plinth: 60, shelves: 1, mark: 'S10' },
  });
}

/** Umyvadlo na desce v koupelně podkroví: skříňka se zásuvkami a pracovní deskou. */
function vanity(c: SampleContext, up: Id) {
  const box: Rect = [600, LOFT_Y[1], 1900, LOFT_Y[1] + 500];
  const cabinetId = cabinet(c, {
    ...{
      storeyId: up,
      box,
      face: 'N',
      height: 500,
      elevation: 280,
      name: 'Skříňka pod umyvadlo',
      mark: 'S11',
    },
  });
  c.run('cabinet.setSpace', { cabinetId, path: [], front: 'drawers', drawers: 2 });
  c.run('worktop.create', { cabinetIds: [cabinetId], name: 'Deska pod umyvadlo', mark: 'PD2' });
  const point = at(1250, LOFT_Y[1] + 60);
  c.run('item.place', { storeyId: up, template: 'washbasinTop', point, rotation: 180 });
}

export function loftFurniture(c: SampleContext) {
  const [g, up] = [c.storeyId, storey(c, LOFT)];
  for (const [template, box, face, params] of GROUND) item(c, g, template, box, face, params);
  for (const [template, box, face, params] of UPPER) item(c, up, template, box, face, params);
  const own = (definition: unknown) => c.run('itemTemplate.create', { definition })[0] ?? '';
  item(c, g, own(SHOWER), [W - 850, Y.bearing[1], W, Y.entry[0]], 'W');
  const shower = Object.values(c.model.itemTypes).find((t) => t.name === SHOWER.name)?.id;
  const glass = Object.values(c.model.materials).find((x) => x.name === 'Sklo')?.id;
  c.run('itemType.update', { typeId: shower, materials: { glass } });
  const south = Y.study[1];
  item(c, g, own(HEAT_PUMP), [8700, south, 9300, south + 600], 'N');
  item(c, g, own(WASHER), [9900, south, 10500, south + 580], 'N');
  const tv: Rect = [X.living[0] - 320, 1535, X.living[0] - 80, 2765];
  item(c, g, own(TELEVISION), tv, 'W', {}, { elevation: 500 });
  wardrobes(c, up);
  vanity(c, up);
}
