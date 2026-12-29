// Návštěvnická deska pultu (mezera z testu pult recepce, STAV-nabytek-atyp Rozhodl Code): pult o dvou výškách
// jako jeden prvek – horní deska podél hran obrysu pracovní desky, i po oblouku.
import { expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardOutlineEdges } from './board-edges.ts';
import { boardBox } from './frame.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek-atyp / mezery recepce 4';

it(`${P}: obdélníková deska – pás 300 přes přední hranu s přesahem 50, horní líc 1100`, () => {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    width: 2000,
    height: 750,
    depth: 700,
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  const top = [...c().boards].filter((b) => b.orientation === 'flat').sort((a, b) => b.z - a.z)[0]!;
  const front = boardOutlineEdges(top).find((e) => e.name === 'přední')!;
  const [lid] = f.run('cabinet.addLedge', {
    cabinetId: id,
    follow: { boardId: top.id, from: front.index, to: front.index },
  });
  const l = c().boards.find((b) => b.id === lid)!;
  const k = boardBox(l);
  expect([k.z + k.dz, k.dy, k.dx]).toEqual([1100, 300, top.length]);
  expect(k.y).toBe(top.y - 50);
  expect(checkIntegrity(f.model)).toEqual([]);
});

it(`${P}: ukázka pult-2v – deska po oblouku čela je dílec téže skříně s obloukem v obrysu`, () => {
  const m0 = buildSample(findSample('pult-2v')!, sequentialIds());
  const c0 = Object.values(m0.cabinets)[0]!;
  const l = c0.boards.find((b) => b.name === 'návštěvnická deska');
  expect(l).toBeDefined();
  expect(l!.outline!.bulges.filter((b) => b !== 0)).toHaveLength(2);
  expect(boardBox(l!).z + boardBox(l!).dz).toBe(1100);
});

it(`${P}: výška pod pracovní deskou – příkaz selže, deska se do korpusu nevloží`, () => {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 2000, height: 750, depth: 700 },
  });
  const c = f.model.cabinets?.[id as string] as Cabinet;
  const top = [...c.boards].filter((b) => b.orientation === 'flat').sort((a, b) => b.z - a.z)[0]!;
  const follow = { boardId: top.id, from: 0, to: 0 };
  expect(() => f.run('cabinet.addLedge', { cabinetId: id, follow, height: 600 })).toThrow(
    /nad pracovní deskou/,
  );
});

it('mezery recepce 3, bod 4: přesah horní desky do strany – overhangStart / overhangEnd prodlouží pás za konce hran', () => {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 2000, height: 750, depth: 700 },
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  const top = [...c().boards].filter((b) => b.orientation === 'flat').sort((a, b) => b.z - a.z)[0]!;
  const front = boardOutlineEdges(top).find((e) => e.name === 'přední')!;
  const follow = { boardId: top.id, from: front.index, to: front.index };
  const [lid] = f.run('cabinet.addLedge', { cabinetId: id, follow, overhangStart: 100, overhangEnd: 40 });
  const k = boardBox(c().boards.find((b) => b.id === lid)!);
  expect(k.dx).toBeCloseTo(top.length + 140, 6);
  expect([top.x - 100, top.x + top.length + 40]).toContain(k.x);
  // Záporný přesah desku zkrátí (ustoupí od boku).
  const [lid2] = f.run('cabinet.addLedge', { cabinetId: id, follow, overhangStart: -200, overhangEnd: -200 });
  expect(boardBox(c().boards.find((b) => b.id === lid2)!).dx).toBeCloseTo(top.length - 400, 6);
});

it(`${P}: deska hlubší, než kolik se kolem rohů vejde – příkaz selže, obrys se nepřeloží přes sebe`, () => {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: { x: 0, y: 0 } };
  const [id] = f.run('cabinet.create', { ...at, width: 600, height: 750, depth: 560 });
  const c = f.model.cabinets[id as string] as Cabinet;
  const top = [...c.boards].filter((b) => b.orientation === 'flat').sort((a, b) => b.z - a.z)[0]!;
  const ledge = (depth: number) =>
    f.editor.execute('cabinet.addLedge', {
      cabinetId: id,
      follow: { boardId: top.id, from: 0, to: 2 },
      depth,
    });
  expect(ledge(600).ok).toBe(false);
  expect(ledge(400).ok).toBe(false);
  expect(ledge(200).ok).toBe(true);
});
