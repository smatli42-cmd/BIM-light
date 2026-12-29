// Revize 09-1: vložení ze schránky (wall.paste) bere popis stěny přesně tak, jak ho dává `specOf` – i
// lichoběžník a obrys – a špatný obsah odmítne jako chybu příkazu, ne výjimkou ani zápisem do modelu.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { checkIntegrity } from '../../integrity/index.ts';
import { fixture, near, room, type Fixture } from '../../testing/fixture.ts';
import { allConnections, allWalls } from '../../wall/queries.ts';
import { connectionsWithin, specOf } from './instantiate.ts';

/** Popis stěny tak, jak ho posílá schránka aplikace (přes JSON). */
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

  it('zkouška vydání 2: oblouk skoro přes celou kružnici vložení i kreslení odmítne, nespadne', () => {
    const f = fixture();
    const id = f.line(vec(0, 0), vec(4000, 0));
    for (const bulge of [100, -1_000_000]) {
      const path = { kind: 'arc', start: vec(12_000, -1000), end: vec(1000, 7500), bulge };
      const drawn = { storeyId: f.storeyId, typeId: f.wall(id).typeId, path };
      for (const r of [paste(f, { ...clip(f, id), path }), f.editor.execute('wall.create', drawn)])
        expect(r.ok ? 'prošlo' : r.error.message).toMatch(/nejvýš 350°/);
    }
    expect(allWalls(f.model)).toHaveLength(1);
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

describe('fronta R1204-4: obrys vložené stěny se sám neprotíná', () => {
  const paste = (points: { x: number; y: number }[]) => {
    const f = fixture();
    const rc = f.model.wallTypes[f.type('ŽB stěna 200')]!;
    const spec = {
      typeId: rc.id,
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 3000, y: 0 } },
      side: 'left',
      referenceLine: 'face',
      outline: { points, bulges: points.map(() => 0) },
    };
    return f.editor.execute('wall.paste', { storeyId: f.storeyId, walls: [spec] });
  };

  it('fronta R1204-4: překřížený obrys se odmítne, obdélník projde', () => {
    const r = paste([vec(0, 0), vec(3000, 1000), vec(3000, 0), vec(0, 2000)]);
    expect(!r.ok && r.error.message).toContain('protíná');
    expect(paste([vec(0, 0), vec(3000, 0), vec(3000, 1000), vec(0, 1000)]).ok).toBe(true);
  });

  it('fronta R1204-4: dva body bez oblouku nemají plochu', () => {
    expect(paste([vec(0, 0), vec(3000, 0)]).ok).toBe(false);
  });
});

describe('revize 2026-12-24 RD-101: přehnaně vypouklý obrys stěny', () => {
  const outline = { points: [vec(6000, 9000), vec(2000, 12000), vec(12000, 5344)], bulges: [150, 0, -1e6] };

  it('RD-101: vložení ze schránky ho odmítne, nespadne', () => {
    const f = fixture();
    const id = f.line(vec(0, 0), vec(4000, 0));
    const r = paste(f, { ...clip(f, id), outline });
    expect(!r.ok && r.error.message).toContain('skoro celá kružnice');
  });

  it('RD-101: stěna z obrysu ho odmítne, nespadne', () => {
    const f = fixture();
    const typeId = f.type('ŽB stěna 200');
    const r = f.editor.execute('wall.fromOutline', { storeyId: f.storeyId, typeId, outline });
    expect(!r.ok && r.error.message).toContain('skoro celá kružnice');
  });

  it.each(['miter', 'butt', 'noJoin'] as const)(
    'základ 24: volba napojení rohu (%s) jde s kopií i vložením ze schránky',
    (style) => {
      const f = fixture();
      const ids = room(f);
      const setting = { miter: 'miter', butt: 'through', noJoin: 'none' }[style];
      f.run('wall.setJoinStyle', { wallId: ids[1], end: 'end', style: setting });
      const choice = (walls: readonly string[]) =>
        allConnections(f.model)
          .filter((c) => walls.includes(c.relating.wallId))
          .map((c) => String([c.noJoin, c.joinStyle, c.throughWallId && walls.indexOf(c.throughWallId)]))
          .sort();
      const want = choice(ids);
      expect(want.filter((x) => x.includes(style === 'noJoin' ? 'true' : style))).toHaveLength(1);
      const transforms = [{ kind: 'translate', vector: vec(0, 9000) }];
      expect(choice(f.run('wall.copy', { wallIds: ids, transforms }))).toEqual(want);
      const connections = connectionsWithin(f.model, ids);
      const walls = ids.map((id) => clip(f, id));
      const pasted = f.run('wall.paste', {
        storeyId: f.storeyId,
        walls,
        connections,
        vector: vec(0, 20_000),
      });
      expect(choice(pasted)).toEqual(want);
    },
  );
});
