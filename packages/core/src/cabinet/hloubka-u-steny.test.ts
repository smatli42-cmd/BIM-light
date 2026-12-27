// Průchod nábytkem 3 (schválené návrhy 2026-12-27): změna hloubky kusu, který stojí zády u stěny, drží záda
// na místě a posune čelo; volně stojící kus drží čelo jako dosud.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { cabinetBox, cabinetFrame, toPlan } from './frame.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

const P = 'průchod nábytkem 3 / hloubka u stěny';

function scene(wall: boolean, template = 'doors') {
  const f = fixture();
  const wallId = f.line(vec(0, 3000), vec(4000, 3000));
  const [id] = f.run('cabinet.createFromTemplate', {
    ...{ template, storeyId: f.storeyId, point: vec(2000, wall ? 2800 : 500), depth: 600 },
    ...(wall && { wallId }),
  });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const y = (back: boolean) => {
    const k = cabinetBox(c());
    return Math.round(toPlan(cabinetFrame(f.model, c()), 0, back ? k.y + k.dy : k.y).y);
  };
  return { f, id: id as string, y };
}

it.each([
  ['skříň', 'doors', 'cabinet.setCorpus'],
  ['lavice', 'bench', 'cabinet.setKit'],
])(`${P}: %s u stěny drží záda, čelo se posune`, (_, template, command) => {
  const { f, id, y } = scene(true, template);
  const back = y(true);
  const front = y(false);
  f.run(command, { cabinetId: id, depth: 450 });
  expect([y(true), y(false) - front]).toEqual([back, 150]);
  f.run(command, { cabinetId: id, depth: 600 });
  expect([y(true), y(false)]).toEqual([back, front]);
});

it(`${P}: volně stojící skříň drží čelo`, () => {
  const { f, id, y } = scene(false);
  const front = y(false);
  f.run('cabinet.setCorpus', { cabinetId: id, depth: 450 });
  expect(y(false)).toBe(front);
});

it(`${P}: šablona s jinou hloubkou nechá skříň u stěny zády na místě`, () => {
  const { f, id, y } = scene(true);
  const back = y(true);
  f.run('cabinet.fromTemplate', { cabinetId: id, template: 'kitchen-upper' });
  expect(y(true)).toBe(back);
});
