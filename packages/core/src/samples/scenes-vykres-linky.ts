// Testovací scéna „výkres linky“ (fronta-nalezu VK2712-1): vymyšlená kuchyňská linka ze spodních, horních a jedné vysoké
// skříně s hotovým výkresem kusu na listu – kóty mají společné řady vně celku. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Spodní řada: šířka, šablona a obsah přihrádky (chybí = podle šablony). */
const LOWER = [
  { width: 600, template: 'doors', space: { front: 'drawers', drawers: 3, drawerHeights: [2, 2, 1] } },
  { width: 800, template: 'kitchen-sink' },
  { width: 600, template: 'kitchen-base' },
  { width: 450, template: 'doors', space: { front: 'door', hinge: 'right', shelves: 2 } },
];
const DEPTH = 560;
/** Vysoká skříň na konci řady; horní skříňky končí ve stejné výšce. */
const TALL = { width: 600, height: 2170, shelves: 5 };
const UPPER = [
  { width: 700, x: 0 },
  { width: 700, x: 700 },
  { width: 450, x: 2000 },
];

/** Linka 3050 mm se sestavou, deskou a mezerou na digestoř; vrátí sestavu, členy a desku. */
export function kitchenLine(c: SampleContext, at = vec(700, 2340)): { id: Id; members: Id[]; worktop: Id } {
  const place = { storeyId: c.storeyId };
  const add = (template: string, x: number, y: number, p: object) =>
    c.run('cabinet.createFromTemplate', {
      ...place,
      template,
      point: vec(at.x + x, at.y + y),
      ...p,
    })[0] as Id;
  let x = 0;
  const lower = LOWER.map(({ width, template, space }) => {
    const id = add(template, x, 0, { width, depth: DEPTH, height: 862 });
    c.run('cabinet.setCorpus', { cabinetId: id, plinth: 100 });
    if (space) c.run('cabinet.setSpace', { cabinetId: id, path: [], ...space });
    x += width;
    return id;
  });
  const tall = add('doors', x, 0, {
    width: TALL.width,
    height: TALL.height,
    depth: DEPTH,
    name: 'Vysoká skříň',
  });
  c.run('cabinet.setCorpus', { cabinetId: tall, plinth: 100 });
  c.run('cabinet.setSpace', {
    cabinetId: tall,
    path: [],
    front: 'door',
    hinge: 'right',
    shelves: TALL.shelves,
  });
  const upper = UPPER.map((u) => add('kitchen-upper', u.x, DEPTH - 320, { width: u.width, depth: 320 }));
  const members = [...lower, tall, ...upper];
  const [id] = c.run('assembly.create', { memberIds: members, name: 'Kuchyňská linka' });
  const [worktop] = c.run('worktop.create', { cabinetIds: lower });
  return { id: id as Id, members, worktop: worktop as Id };
}

export const VYKRES_LINKY_SCENE: Sample = {
  key: 'vykres-linky',
  title: 'Výkres kuchyňské linky – společné řady kót vně celku a list',
  kind: 'scena',
  date: '2026-12-27',
  description:
    'Vymyšlená linka 3 050 mm: čtyři spodní skříňky s deskou, vysoká skříň a tři horní s mezerou na digestoř. Výkres ' +
    'kusu má společné řady kót vně celku: dole dílce, skříně a celková míra, nahoře horní skříňky, po stranách výšky. ' +
    'Zkus: v čele klikni na číslo kóty › Smazat kótu, pak Zpět; změň šířku skříňky – řady se přepočítají. Pohledy jsou v Obsahu › Projekt i ' +
    'Pohledy a teprve z nich na listu (Obsah › Výkresy). ' +
    'AI: „udělej výkres kuchyňské linky a dej ho na list“ (pieceDrawing.create, organizer.addView, pieceDrawing.place).',
  build(c) {
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(0, 0), vec(4600, 0), vec(4600, 3200), vec(0, 3200)],
    });
    const { id } = kitchenLine(c);
    const [drawing] = c.run('pieceDrawing.create', { targetId: id, view3d: true });
    c.run('organizer.addView', { source: { kind: 'pieceDrawing', id: drawing } });
    c.run('pieceDrawing.place', { drawingId: drawing });
  },
};
