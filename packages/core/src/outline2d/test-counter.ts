// Vymyšlený pult pro testy PM4 (navrh-pdf-podklad 6.2): deska 3000 × 700 × 25 nahoře (z 725) s rohem R 100
// vpředu vlevo, dva boky 18 × 550 × 725 pod deskou a 14 lamel 20 × 40 × 650 před čelem desky v rozteči 200.
import { vec } from '../geometry/index.ts';
import type { Fixture } from '../testing/fixture.ts';
import type { Cabinet } from '../cabinet/types.ts';

const fail = (): never => {
  throw new Error('skříň bez vodorovné desky');
};

const Q = Math.tan(Math.PI / 8);
export const PULT = { width: 3000, depth: 700, top: 725, desk: 25, slats: 14, pitch: 200, x0: 160 } as const;

/** Pult v modelu fixture; vrací id skříně. */
export function pm4Counter(f: Fixture): string {
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: PULT.width, height: 750, depth: PULT.depth, plinth: 0, shelves: 0, doors: 0 },
  });
  const cabinetId = id as string;
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const flats = c().boards.filter((b) => b.orientation === 'flat');
  const top = (flats.sort((a, b) => b.z - a.z)[0] ?? fail()).id;
  const others = c()
    .boards.filter((b) => b.id !== top)
    .map((b) => b.id);
  f.run('cabinet.deleteBoards', { cabinetId, boardIds: others });
  const desk = { x: 0, y: 0, z: PULT.top, length: PULT.width, width: PULT.depth, thickness: PULT.desk };
  f.run('cabinet.setBoard', { cabinetId, boardId: top, name: 'deska', ...desk });
  const add = (p: object) => f.run('cabinet.addBoard', { cabinetId, role: 'carcass', ...p });
  f.run('cabinet.setBoardOutline', {
    cabinetId,
    boardId: top,
    contour: {
      points: [vec(0, 100), vec(100, 0), vec(3000, 0), vec(3000, 700), vec(0, 700)],
      bulges: [Q, 0, 0, 0, 0],
    },
  });
  for (const [name, x] of [
    ['bok levý', 0],
    ['bok pravý', 2982],
  ] as const)
    add({ name, orientation: 'side', x, y: 100, length: 550, width: 725, thickness: 18 });
  for (let i = 0; i < PULT.slats; i++)
    add({
      name: `lamela ${i + 1}`,
      orientation: 'front',
      x: PULT.x0 + i * PULT.pitch,
      y: -40,
      z: 50,
      length: 20,
      width: 650,
      thickness: 40,
    });
  return cabinetId;
}
