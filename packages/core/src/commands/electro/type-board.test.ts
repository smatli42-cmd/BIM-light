// Revize 2026-12-24 (RD-57): rozměry rozvaděče zadané jen zčásti (typicky přes AI).
import { expect, it } from 'vitest';
import { electroFixture, T } from '../../electro/test-helpers.ts';

it('revize 2026-12-24 RD-57: změna šířky rozvaděče nechá jeho výšku, hloubku a zapuštění', () => {
  const f = electroFixture();
  const typeId = T('board-main');
  const before = f.model.electroTypes[typeId]?.board;
  f.run('electroType.update', { typeId, board: { width: 750 } });
  expect(f.model.electroTypes[typeId]?.board).toEqual({ ...before, width: 750 });
});

it('revize 2026-12-24 RD-57: nový typ a typ změněný na rozvaděč mají všechny čtyři rozměry', () => {
  const f = electroFixture();
  const symbol = { kind: 'board', board: 'sub' };
  const groupId = f.model.electroTypes[T('board-main')]?.groupId;
  const [id] = f.run('electroType.create', { name: 'Skříňka', groupId, symbol, board: { recess: 100 } });
  f.run('electroType.update', { typeId: T('socket'), symbol, board: { width: 1500, recess: 300 } });
  expect(f.model.electroTypes[id ?? '']?.board).toEqual({ width: 600, height: 800, depth: 150, recess: 100 });
  expect(f.model.electroTypes[T('socket')]?.board).toEqual({
    width: 1500,
    height: 800,
    depth: 150,
    recess: 300,
  });
});
