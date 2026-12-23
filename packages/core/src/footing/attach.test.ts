// Revize 2026-12-24 RS-1: samostatný pas se vrací pod stěnu, která jde s ním, ne pod příčku napojenou do T.
import { expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { bareHouse } from '../testing/foundation-house.ts';
import { footingUnder } from './resolve.ts';

const line = (x0: number, y0: number, x1: number, y1: number) => ({
  kind: 'line',
  start: { x: x0, y: y0 },
  end: { x: x1, y: y1 },
});

it('navrh-zaklady 3.4 (revize RS-1): pas odsazený od stěny se vrátí pod ni, i když v jeho středu začíná příčka', () => {
  const h = bareHouse();
  const partition = Object.values(h.model.wallTypes).find((t) => t.name === 'Příčka 135')?.id;
  const wall = (typeId: Id | undefined, path: object) =>
    h.run('wall.create', { storeyId: h.storeyId, typeId, path, autoConnect: true })[0] ?? '';
  const bearing = wall(h.type('Nosná zeď 330'), line(30000, 0, 40000, 0));
  const tee = wall(partition, line(35000, 0, 35000, 4000));
  h.run('footing.create', { wallId: bearing });
  const id = footingUnder(h.model, bearing)?.id ?? '';
  h.run('footing.update', { footingIds: [id], followWall: false });
  h.run('selection.move', { footingIds: [id], vector: { x: 0, y: 180 } });
  h.run('footing.alignToWall', { footingIds: [id] });
  expect(footingUnder(h.model, tee)).toBeNull();
  expect(footingUnder(h.model, bearing)?.id).toBe(id);
});
