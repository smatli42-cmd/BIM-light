// Kuchyň domu s podkrovím: linka do L pod oknem – vysoké skříně s lednicí a troubou u nosné zdi, varná deska
// s digestoří, dřez pod oknem, myčka vedle něj, horní skříňky na západní zdi. Dřez a deska řežou pracovní desku.
import { isFront } from '../cabinet/roles.ts';
import type { Id } from '../ids/index.ts';
import { at, H } from './loft-house-plan.ts';
import { cabinet, item, type CabinetSpec, type Rect } from './loft-house-place.ts';
import type { SampleContext } from './types.ts';

const BASE = { height: 870, plinth: 100 };
/** Líc spodních skříněk severní řady. */
const FRONT = H - 600;

/** Vysoké skříně: vestavná lednice a trouba nad zásuvkami. */
function tall(c: SampleContext, put: (s: Omit<CabinetSpec, 'storeyId'>) => Id) {
  const high = { face: 'E', height: 2200, plinth: 100 } as const;
  const fridge = put({ ...high, box: [0, 4630, 600, 5230], name: 'Skříň s lednicí', mark: 'K1' });
  c.run('cabinet.splitSpace', { cabinetId: fridge, path: [], dir: 'rows' });
  c.run('cabinet.setSpaceSize', { cabinetId: fridge, path: [1], size: 1780 });
  c.run('cabinet.setSpace', { cabinetId: fridge, path: [0], front: 'door', hinge: 'left' });
  c.run('item.place', { template: 'fridge', mount: { kind: 'slot', cabinetId: fridge, path: [1] } });
  const oven = put({ ...high, box: [0, 5230, 600, 5830], name: 'Skříň s troubou', mark: 'K2' });
  c.run('cabinet.splitSpace', { cabinetId: oven, path: [], dir: 'rows', count: 3 });
  c.run('cabinet.setSpaceSize', { cabinetId: oven, path: [1], size: 600 });
  c.run('cabinet.setSpaceSize', { cabinetId: oven, path: [2], size: 700 });
  c.run('cabinet.setSpace', { cabinetId: oven, path: [0], front: 'door', hinge: 'left', shelves: 1 });
  c.run('cabinet.setSpace', { cabinetId: oven, path: [2], front: 'drawers', drawers: 2 });
  c.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: oven, path: [1] } });
}

export function loftKitchen(c: SampleContext) {
  const g = c.storeyId;
  const put = (s: Omit<CabinetSpec, 'storeyId'>) => cabinet(c, { storeyId: g, ...s });
  tall(c, put);
  const drawers = (box: Rect, face: 'E' | 'S', mark: string, name: string, extra = {}) => {
    const cabinetId = put({ ...BASE, box, face, name, mark, ...extra });
    c.run('cabinet.setSpace', { cabinetId, path: [], front: 'drawers', drawers: 3 });
    return cabinetId;
  };
  const hob = drawers([0, 5830, 600, 6430], 'E', 'K3', 'Skříňka pod varnou deskou', { top: 'rails' });
  const west = drawers([0, 6430, 600, FRONT], 'E', 'K4', 'Skříňka se zásuvkami');
  const corner = put({ ...BASE, box: [0, FRONT, 600, H], face: 'E', name: 'Skříňka rohová', mark: 'K5' });
  const door = { ...BASE, face: 'S', name: 'Skříňka spodní', doors: 2, shelves: 1 } as const;
  const left = put({ ...door, box: [600, FRONT, 1400, H], mark: 'K6' });
  const sink = put({
    ...BASE,
    ...{
      box: [1400, FRONT, 2000, H],
      face: 'S',
      name: 'Skříňka pod dřez',
      mark: 'K7',
      template: 'kitchen-sink',
    },
  });
  const dish = put({
    box: [2000, FRONT, 2636, H],
    face: 'S',
    height: 870,
    name: 'Myčka v lince',
    mark: 'K8',
  });
  c.run('item.place', { template: 'dishwasher', mount: { kind: 'slot', cabinetId: dish, path: [] } });
  const right = put({ ...door, box: [2636, FRONT, 3300, H], mark: 'K9' });
  worktopAndUppers(c, [left, sink, dish, right, hob, west, corner]);
  wasteSign(c, sink);
}

/** Odpad pod dřezem: vygravírovaný piktogram na čele (atyp A6). */
function wasteSign(c: SampleContext, cabinetId: Id) {
  const host = c.model.cabinets[cabinetId]?.boards.find(isFront)?.id;
  c.run('cabinet.addGraphic', { cabinetId, host, symbol: 'smes', height: 60, right: 40, top: 40 });
}

/** Pracovní deska přes obě řady s dřezem a varnou deskou, digestoř a horní skříňky na západní zdi. */
function worktopAndUppers(c: SampleContext, cabinetIds: Id[]) {
  const g = c.storeyId;
  c.run('worktop.create', {
    ...{ cabinetIds, joints: [600] },
    ...{ name: 'Pracovní deska kuchyně', mark: 'PD1' },
  });
  c.run('item.place', { template: 'sink', storeyId: g, point: at(1700, H - 50) });
  c.run('item.place', {
    template: 'hob',
    storeyId: g,
    point: at(50, 6130),
    rotation: 90,
    params: { depth: 450 },
  });
  item(c, g, 'hood', [0, 5830, 500, 6430], 'E', {}, { elevation: 1560 });
  const upper = {
    face: 'E',
    height: 750,
    elevation: 1450,
    name: 'Skříňka horní',
    template: 'kitchen-upper',
  } as const;
  cabinet(c, { ...upper, storeyId: g, box: [0, 6430, 350, 7165], mark: 'K10' });
  cabinet(c, { ...upper, storeyId: g, box: [0, 7165, 350, H], mark: 'K11' });
}
