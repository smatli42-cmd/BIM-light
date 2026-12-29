import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { CommandFailure } from '../commands/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { omitIds } from '../model/update.ts';
import { fixture, near, room } from '../testing/fixture.ts';
import { getWall, wallSection } from './queries.ts';

describe('katalog-kresleni / část 7 a základ 25: pohne se vybraná, napojené se natáhnou, ostatní stojí', () => {
  it('část 7: odsazení stěny natáhne obě navazující stěny v rozích, protější stojí', () => {
    const f = fixture();
    const [left, top, right, bottom] = room(f);
    const before = { right: f.wall(right).path, bottom: f.wall(bottom).path };
    f.run('wall.offset', { wallId: top, distance: 500 });
    expect(f.wall(top).path.start.y).toBeCloseTo(3500);
    expect(f.wall(left).path.end).toEqual({ x: 0, y: 3500 });
    expect(f.wall(right).path.start).toEqual({ x: 4000, y: 3500 });
    expect(f.wall(right).path.end).toEqual(before.right.end);
    expect(f.wall(bottom).path).toEqual(before.bottom);
  });

  it('základ 25: příčka končící na líci zdi zůstane na líci, když se zeď jen prodlouží', () => {
    const f = fixture();
    const [left, top] = room(f);
    const middle = f.line({ x: 0, y: 1500 }, { x: 4000, y: 1500 });
    f.run('wall.connect', { wallId: middle, end: 'start', toWallId: left, at: 'ATPATH' });
    const stem = f.line(
      { x: 2000, y: 1800 },
      { x: 2000, y: 3000 },
      {
        connections: [
          { end: 'start', wallId: middle, at: 'ATPATH' },
          { end: 'end', wallId: top, at: 'ATPATH' },
        ],
      },
    );
    f.run('wall.move', { wallIds: [left], vector: { x: -200, y: 0 } });
    expect(f.wall(middle).path.start).toEqual({ x: -200, y: 1500 });
    expect(f.wall(stem).path.start).toEqual({ x: 2000, y: 1800 });
    f.run('wall.move', { wallIds: [middle], vector: { x: 0, y: 100 } });
    expect(f.wall(stem).path.start).toEqual({ x: 2000, y: 1600 });
  });

  it('část 7: odsazení hostitele natáhne stěnu napojenou T uprostřed', () => {
    const f = fixture();
    const host = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const stem = f.line(
      { x: 3000, y: 0 },
      { x: 3000, y: -3000 },
      {
        connections: [{ end: 'start', wallId: host, at: 'ATPATH' }],
      },
    );
    f.run('wall.offset', { wallId: host, distance: -1000 });
    expect(f.wall(stem).path.start.y).toBeCloseTo(-1000);
    expect(f.wall(stem).path.end.y).toBeCloseTo(-3000);
  });

  it('část 7: šikmá navazující stěna zachová směr a změní délku', () => {
    const f = fixture();
    const host = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const slant = f.line(
      { x: 3000, y: 0 },
      { x: 6000, y: -3000 },
      {
        connections: [{ end: 'start', wallId: host, at: 'ATPATH' }],
      },
    );
    f.run('wall.offset', { wallId: host, distance: -1000 });
    expect(near(f.wall(slant).path.start, { x: 4000, y: -1000 }, 1e-6)).toBe(true);
  });

  it('regrese z prototypu: při posunu jedné ze dvou protilehlých stěn se hýbe jen ta vybraná', () => {
    const f = fixture();
    const [left, , right] = room(f);
    const rightBefore = f.wall(right).path;
    f.run('wall.move', { wallIds: [left], vector: { x: -500, y: 0 } });
    expect(f.wall(left).path.start.x).toBe(-500);
    expect(f.wall(right).path).toEqual(rightBefore);
  });

  it('základ 25: posun více stěn najednou natáhne jen napojené', () => {
    const f = fixture();
    const [left, top, right, bottom] = room(f);
    f.run('wall.move', { wallIds: [left, right], vector: { x: 0, y: 200 } });
    expect(f.wall(top).path.start.y).toBe(3000);
    expect(f.wall(bottom).path.start.y).toBe(0);
    expect(f.wall(left).path.start).toEqual({ x: 0, y: 0 });
  });

  it.each([
    [0, 500],
    [0, -500],
    [1000, 0],
    [-6000, 0],
    [700, 500],
  ])('základ 25: posun dvou protilehlých stěn o %i, %i drží oba rohy a nezávisí na pořadí výběru', (x, y) => {
    const moved = (pick: readonly number[]) => {
      const f = fixture();
      const ids = room(f);
      f.run('wall.move', { wallIds: pick.map((i) => ids[i]), vector: { x, y } });
      return ids.map((id) => f.wall(id).path);
    };
    const paths = moved([1, 3]);
    paths.forEach((p, i) => expect(p.end).toEqual(paths[(i + 1) % 4]?.start));
    // Vybrané se posunou jen napříč, podél sebe je drží stojící stěny; ty se natáhnou na obě strany.
    expect(paths[1]).toMatchObject({ start: { x: 0, y: 3000 + y }, end: { x: 4000, y: 3000 + y } });
    expect(paths[3]).toMatchObject({ start: { x: 4000, y }, end: { x: 0, y } });
    expect(moved([3, 1])).toEqual(paths);
  });

  it('základ 25: stěna mezi dvěma posunutými v jedné přímce jede s nimi, neotočí se', () => {
    const f = fixture();
    const a = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    const c = f.line({ x: 8000, y: 0 }, { x: 12000, y: 0 });
    const at = (end: string, wallId: string, to: string) => ({ end, wallId, at: to });
    const b = f.line(
      { x: 4000, y: 0 },
      { x: 8000, y: 0 },
      { connections: [at('start', a, 'ATEND'), at('end', c, 'ATSTART')] },
    );
    f.run('wall.move', { wallIds: [a, c], vector: { x: 0, y: 500 } });
    expect(f.wall(b).path).toMatchObject({ start: { x: 4000, y: 500 }, end: { x: 8000, y: 500 } });
    expect(f.wall(c).path).toMatchObject({ start: { x: 8000, y: 500 }, end: { x: 12000, y: 500 } });
  });

  it('katalog-kresleni / část 5: tažení uzlu – stěna napojená v rohu jde s ním', () => {
    const f = fixture();
    const [left, top] = room(f);
    f.run('wall.moveEndpoint', { wallId: left, end: 'end', point: { x: 500, y: 3500 } });
    expect(f.wall(top).path.start).toEqual({ x: 500, y: 3500 });
    expect(f.wall(top).path.end).toEqual({ x: 4000, y: 3000 });
  });

  it('základ 25: změna délky posune uchopený konec, kolmá stěna jde s ním, další se natáhne', () => {
    const f = fixture();
    const [left, top, right, bottom] = room(f);
    f.run('wall.setLength', { wallId: top, end: 'end', length: 5000 });
    expect(f.wall(top).path.end).toEqual({ x: 5000, y: 3000 });
    expect(f.wall(right).path.end).toEqual({ x: 5000, y: 0 });
    expect(f.wall(bottom).path.start).toEqual({ x: 5000, y: 0 });
    expect(f.wall(left).path.start).toEqual({ x: 0, y: 0 });
    f.run('wall.setLength', { wallId: top, end: 'start', length: 4500 });
    expect(f.wall(top).path.start).toEqual({ x: 500, y: 3000 });
    expect(f.wall(top).path.end).toEqual({ x: 5000, y: 3000 });
  });

  it('základ 24: odpojení roh zruší a další posun už souseda netáhne', () => {
    const f = fixture();
    const [left, top] = room(f);
    f.run('wall.disconnect', { wallId: left, end: 'end' });
    f.run('wall.offset', { wallId: top, distance: 500 });
    expect(f.wall(left).path.end).toEqual({ x: 0, y: 3000 });
  });

  it('fronta 10-3: visící napojení na neexistující stěnu posun nezastaví', () => {
    const f = fixture();
    const [left, top] = room(f);
    const m = { ...f.model, elements: omitIds(f.model.elements, [left]) };
    const editor = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9) });
    const r = editor.execute('wall.move', { wallIds: [top], vector: { x: 0, y: 500 } });
    expect(r.ok ? '' : r.error.message).toBe('');
    expect(getWall(editor.model, top).path.start.y).toBe(3500);
  });

  it('fronta 10-3: stěna s neexistujícím typem = odmítnutí, ne pád programu', () => {
    const f = fixture();
    const w = f.line({ x: 0, y: 0 }, { x: 3000, y: 0 });
    const model = { ...f.model, wallTypes: {} };
    expect(() => getWall(model, 'neni')).toThrow(CommandFailure);
    expect(() => wallSection(model, getWall(model, w))).toThrow(CommandFailure);
  });
});
