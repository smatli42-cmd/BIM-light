// Testovací scéna „pult knihovny“ (fronta-nalezu-2 PK-5, PK-7, PK-8, PK2-4, PK2-5): vymyšlený obslužný pult
// knihovny – volná deska ve tvaru L bez skříní pod ní na ocelových trojúhelníkových konzolách, ohýbaná clona
// jen přes část čela, kontejner s nestejnými zásuvkami na kolečkách a výkres kusu se dvěma řezy.
// Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const L = [vec(0, 0), vec(2400, 0), vec(2400, 1200), vec(1800, 1200), vec(1800, 650), vec(0, 650)];

export const PULT_KNIHOVNA_SCENE: Sample = {
  key: 'pult-knihovna',
  title: 'Pult knihovny – volná deska na konzolách, kontejner na kolečkách',
  kind: 'scena',
  date: '2026-12-20',
  description:
    'Obslužný pult knihovny P2 (vymyšlené rozměry): volná pracovní deska L (cabinet.createTop) bez skříní ' +
    'pod ní na dvou ocelových konzolách (trojúhelník, ocel lakovaná černá), clona čela z ohýbané desky jen ' +
    'mezi 300 a 2 100 mm hrany (follow › fromLength / toLength). Kontejner K2: zásuvky 2 : 1 : 1 jedním ' +
    'příkazem (setSpace › drawerHeights) a 4 kolečka pod dnem (addFitting › caster). Výkres kusu má řez ' +
    'A u konzoly a řez B přes rameno L (pieceDrawing.addView › at).',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-400, -900), vec(4600, -900), vec(4600, 2400), vec(-400, 2400)],
      closed: true,
    });
    const [id] = c.run('cabinet.createTop', {
      storeyId: c.storeyId,
      point: vec(0, 0),
      elevation: 875,
      contour: { points: L },
      mark: 'P2',
      name: 'Pult knihovny',
    });
    for (const x of [300, 1500])
      c.run('cabinet.addBoard', {
        cabinetId: id,
        role: 'carcass',
        orientation: 'side',
        ...{ x, y: 100, z: -500, length: 450, width: 500, thickness: 10 },
        triangle: 'top-left',
        name: 'konzola',
      });
    const boards = c.model.cabinets[id ?? '']?.boards ?? [];
    const top = boards[0]?.id ?? '';
    const brackets = boards.filter((b) => b.name === 'konzola').map((b) => b.id);
    c.run('cabinet.paint', { cabinetId: id, decor: 'steel-painted', target: 'boards', boardIds: brackets });
    c.run('cabinet.addBentBoard', {
      cabinetId: id,
      follow: { boardId: top, from: 0, to: 0, offset: 25, fromLength: 300, toLength: 2100 },
      ...{ z: -600, height: 580, thickness: 18 },
      name: 'clona čela',
    });
    const [drawingId] = c.run('pieceDrawing.create', { targetId: id, sides: ['top', 'front'] });
    for (const at of [300, 2100]) c.run('pieceDrawing.addView', { drawingId, side: 'section', at });
    pedestal(c);
  },
};

/** Kontejner pod pultem: zásuvky 2 : 1 : 1 a kolečka pod dnem. */
function pedestal(c: SampleContext): void {
  const [k] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(2000, 700),
    ...{ width: 400, height: 600, depth: 450, shelves: 0, doors: 0, plinth: 0 },
    elevation: 75,
    mark: 'K2',
    name: 'Kontejner',
  });
  c.run('cabinet.setSpace', { cabinetId: k, path: [], front: 'drawers', drawerHeights: [2, 1, 1] });
  const bottom = c.model.cabinets[k ?? '']?.boards.find((b) => b.gen === 'bottom')?.id;
  c.run('cabinet.addFitting', { cabinetId: k, kind: 'caster', host: bottom, height: 75 });
}
