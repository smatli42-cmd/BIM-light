// Průchod nábytkem 3 (schválené návrhy 2026-12-27): zaoblení rohů desky číslem – každý roh zvlášť i všechny najednou.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardCorners } from './board-corners.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'průchod nábytkem 3 / zaoblení rohů číslem';

function board(role = 'shelf') {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0), width: 1036, height: 850, depth: 600, shelves: 1 },
  });
  const b = () =>
    (f.model.cabinets[id as string] as Cabinet).boards.find((x) => x.role.startsWith(role)) as Board;
  const params = (radius: number, corners?: number[]) => ({
    ...{ cabinetId: id, boardId: b().id, radius },
    ...(corners && { corners }),
  });
  const round = (radius: number, corners?: number[]) =>
    f.run('cabinet.roundCorners', params(radius, corners));
  const refuse = (radius: number, corners?: number[]) => {
    const r = f.editor.execute('cabinet.roundCorners', params(radius, corners));
    return r.ok ? '' : r.error.message;
  };
  const radii = () => Object.fromEntries(boardCorners(b()).map((x) => [x.name, x.radius]));
  const index = (name: string) => boardCorners(b()).find((x) => x.name === name)?.index as number;
  return { f, id: id as string, b, round, refuse, radii, index };
}

it(`${P}: jeden roh, potom všechny, potom zpět ostrý obdélník`, () => {
  const x = board();
  const size = [x.b().length, x.b().width];
  expect(Object.keys(x.radii())).toEqual(['přední levý', 'přední pravý', 'zadní pravý', 'zadní levý']);
  x.round(60, [x.index('přední pravý')]);
  expect(x.radii()).toEqual({ 'přední levý': 0, 'přední pravý': 60, 'zadní pravý': 0, 'zadní levý': 0 });
  x.round(25, [x.index('zadní levý')]);
  expect(x.radii()).toMatchObject({ 'přední pravý': 60, 'zadní levý': 25 });
  x.round(80);
  expect(Object.values(x.radii())).toEqual([80, 80, 80, 80]);
  expect(x.b().outline?.points).toHaveLength(8);
  expect([x.b().length, x.b().width]).toEqual(size);
  x.round(0);
  expect(x.b().outline).toBeUndefined();
});

it(`${P}: největší poloměr jde nastavit a znovu změnit, větší se odmítne`, () => {
  const x = board();
  const half = Math.floor(x.b().width / 2);
  expect(x.refuse(half + 5)).toContain('nevejde');
  x.round(half);
  expect(Object.values(x.radii())).toEqual([half, half, half, half]);
  x.round(30);
  expect(Object.values(x.radii())).toEqual([30, 30, 30, 30]);
  expect(x.refuse(10, [9])).toContain('Roh 9');
});

it(`${P}: trojúhelník a svislá bočnice; profil hrany roh obejde`, () => {
  const x = board();
  const { length: l, width: w } = x.b();
  const contour = { points: [vec(0, 0), vec(l, 0), vec(0, w)], bulges: [0, 0, 0] };
  x.f.run('cabinet.setBoardOutline', { cabinetId: x.id, boardId: x.b().id, contour });
  x.round(20);
  expect(Object.values(x.radii())).toEqual([20, 20, 20]);
  const side = board('carcass');
  side.round(100, [side.index('horní přední')]);
  expect(side.radii()).toMatchObject({ 'horní přední': 100, 'horní zadní': 0 });
  const [profileId] = side.f.run('profile.create', { template: 'hrana-r3' });
  for (const edge of [0, 1, 2, 3, 4])
    side.f.editor.execute('cabinet.setEdgeProfile', {
      ...{ cabinetId: side.id, boardId: side.b().id, edge, profileId },
    });
  side.round(150, [side.index('horní přední')]);
  expect(Object.keys(side.b().edgeProfiles ?? {})).toHaveLength(5);
});
