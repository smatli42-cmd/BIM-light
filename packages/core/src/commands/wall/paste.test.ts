// Revize 09-1: vložení ze schránky (wall.paste) bere popis stěny přesně tak, jak ho dává `specOf` – i
// lichoběžník a obrys – a špatný obsah odmítne jako chybu příkazu, ne výjimkou ani zápisem do modelu.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { checkIntegrity } from '../../integrity/index.ts';
import { fixture, near, type Fixture } from '../../testing/fixture.ts';
import { allWalls } from '../../wall/queries.ts';
import { specOf } from './instantiate.ts';

/** Popis stěny tak, jak ho posílá schránka sandboxu (přes JSON). */
const clip = (f: Fixture, id: string) => JSON.parse(JSON.stringify(specOf(f.wall(id), f.model))) as object;
const paste = (f: Fixture, wall: object) =>
  f.editor.execute('wall.paste', { storeyId: f.storeyId, walls: [wall], vector: vec(0, 5000) });
const BOX = { points: [vec(0, 0), vec(3000, 0), vec(3000, 400), vec(0, 400)], bulges: [0, 0, 0, 0] };

describe('revize 09-1: vložení stěn ze schránky', () => {
  it('revize 09-1: lichoběžníková stěna se vloží i s proměnnou tloušťkou', () => {
    const f = fixture();
    const id = f.line(vec(0, 0), vec(4000, 0), { thicknessStart: 300, thicknessEnd: 600 });
    const r = paste(f, clip(f, id));
    expect(r.ok ? '' : r.error.message).toBe('');
    const copy = allWalls(f.model).find((w) => w.id !== id)!;
    expect(copy.taper).toEqual(f.wall(id).taper);
    expect(near(copy.path.start, vec(0, 5000))).toBe(true);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 09-1: stěna z obrysu se vloží i s obrysem', () => {
    const f = fixture();
    const rc = Object.values(f.model.wallTypes).find((t) => t.bands.every((b) => b.layers.length === 1))!;
    const [id] = f.run('wall.fromOutline', { storeyId: f.storeyId, typeId: rc.id, outline: BOX });
    const r = paste(f, clip(f, id!));
    expect(r.ok ? '' : r.error.message).toBe('');
    const copy = allWalls(f.model).find((w) => w.id !== id)!;
    expect(copy.outline).toEqual(f.wall(id!).outline);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 09-1: neznámý stav se odmítne a do modelu se nezapíše', () => {
    const f = fixture();
    const id = f.line(vec(0, 0), vec(4000, 0));
    const r = paste(f, { ...clip(f, id), status: 'xyz' });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.code).toBe('invalid-params');
    expect(allWalls(f.model)).toHaveLength(1);
  });

  it('revize 09-1: špatná výška je odmítnutí příkazu, ne výjimka', () => {
    const f = fixture();
    const id = f.line(vec(0, 0), vec(4000, 0));
    for (const height of [
      { top: 'vysoko' },
      { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'x' } },
    ]) {
      const r = paste(f, { ...clip(f, id), height });
      expect(r.ok).toBe(false);
      expect(!r.ok && r.error.code).toBe('invalid-params');
    }
    expect(allWalls(f.model)).toHaveLength(1);
  });

  it('revize 09-1: špatný horní profil, lichoběžník a otvor bez rozměrů se odmítnou', () => {
    const f = fixture();
    const id = f.line(vec(0, 0), vec(4000, 0));
    const bad = [
      { topProfile: { kind: 'polygon', points: [{ x: 0, z: -5 }] } },
      { taper: { start: -1, end: 300 } },
      { outline: { points: [vec(0, 0)], bulges: [0] } },
      { openings: [{ kind: 'window' }] },
    ];
    for (const extra of bad)
      expect(paste(f, { ...clip(f, id), ...extra }).ok, JSON.stringify(extra)).toBe(false);
    expect(allWalls(f.model)).toHaveLength(1);
  });
});
