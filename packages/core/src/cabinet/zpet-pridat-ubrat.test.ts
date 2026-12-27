// Přidat a zase ubrat nechá přihrádku, jak byla (nález koordinátora 2026-12-27 ke skládání skříně): pár dvířek
// zůstane párem, zásuvky, police ani tyč se neztratí. Platí pro − u ikony (stepInside) i pro Sloučit (joinSpaces).
import { describe, expect, it } from 'vitest';

import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { spacesOf } from './spaces.ts';
import type { CabinetSpace } from './types.ts';

const P = 'pokyn uživatele 2026-12-27 / přidat a ubrat';

function setup(set: Record<string, unknown>) {
  const f = fixture();
  const { run } = f;
  const size = { width: 1000, height: 2200, depth: 600, shelves: 0, doors: 0 };
  const cabinetId = run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...size })[0] as string;
  run('cabinet.setSpace', { cabinetId, path: [], ...set });
  const c = () => f.model.cabinets[cabinetId]!;
  const step = (kind: string, remove = false) => run('cabinet.stepInside', { cabinetId, kind, remove });
  const join = () =>
    run('cabinet.joinSpaces', { cabinetId, boardId: c().boards.find((b) => b.gen?.startsWith('bar:'))!.id });
  const plain = () => {
    const { id: _i, hinge: _h, ...s } = spacesOf(c()) as CabinetSpace;
    return { ...s, rails: s.rails?.map((r) => r.kind) };
  };
  return { run, c, step, join, plain, cabinetId };
}

const CASES: [string, Record<string, unknown>][] = [
  ['pár dvířek s madlem', { front: 'doors', handle: { template: 'handleBar' } }],
  ['dvířka vlevo', { front: 'door', hinge: 'left' }],
  ['dvířka vpravo', { front: 'door', hinge: 'right' }],
  ['4 zásuvky', { front: 'drawers', drawers: 4 }],
  ['5 zásuvek', { front: 'drawers', drawers: 5 }],
  ['3 police', { shelves: 3 }],
  ['1 police', { shelves: 1 }],
  ['2 výsuvné police', { pullOuts: 2 }],
  ['tyč a police za párem dvířek', { front: 'doors', rail: true, shelves: 1 }],
];

describe(P, () => {
  for (const [name, set] of CASES)
    for (const kind of ['divider', 'fixedShelf'])
      for (const how of ['ubrat', 'sloučit', 'zrušit dělení'])
        it(`${P}: ${name}, ${kind} přidat a ${how} = stejná přihrádka`, () => {
          const x = setup(set);
          const [before, hinge] = [x.plain(), (spacesOf(x.c()) as CabinetSpace).hinge];
          x.step(kind);
          if (how === 'ubrat') x.step(kind, true);
          else if (how === 'sloučit') x.join();
          else x.run('cabinet.mergeSpace', { cabinetId: x.cabinetId, path: [0] });
          const { pullOuts, ...now } = x.plain();
          expect({ ...now, ...(pullOuts && { pullOuts }) }).toEqual(before);
          if (before.front === 'door') expect((spacesOf(x.c()) as CabinetSpace).hinge).toBe(hinge);
        });

  it(`${P}: dvě příčky po jedné ubrané vrátí pár; druhé křídlo si nechá svůj dekor`, () => {
    const x = setup({ front: 'doors' });
    x.step('divider');
    x.step('divider');
    x.step('divider', true);
    const right = x.c().boards.find((b) => b.gen === 'front:1:0')!;
    x.step('divider', true);
    expect(x.plain().front).toBe('doors');
    expect(x.c().boards.find((b) => b.gen === 'front:r:1')?.id).toBe(right.id);
  });

  it(`${P}: sloučit dva sloupce, které k sobě nepatřily, nechá obsah prvního`, () => {
    const x = setup({ front: 'none' });
    x.step('divider');
    x.run('cabinet.setSpace', { cabinetId: x.cabinetId, path: [0], front: 'door', hinge: 'right' });
    x.run('cabinet.setSpace', { cabinetId: x.cabinetId, path: [1], front: 'door', hinge: 'left' });
    x.join();
    expect(x.plain().front).toBe('door');
  });

  it(`${P}: celé dělení zrušené příkazem mergeSpace vrátí pár také`, () => {
    const x = setup({ front: 'doors' });
    x.step('divider');
    x.run('cabinet.mergeSpace', { cabinetId: x.cabinetId, path: [0] });
    expect(x.plain().front).toBe('doors');
  });
});
