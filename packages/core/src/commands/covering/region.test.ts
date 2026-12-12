import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../../covering/surfaces.ts';
import { roomTiling } from '../../covering/tiles.ts';
import { coveringTypeUsage, replaceCoveringType } from '../../covering/usage.ts';
import { vec } from '../../geometry/index.ts';
import { coveringFaceZones } from '../../queries/covering-face-zones.ts';
import { modelIntegrity } from '../../queries/integrity.ts';
import { testBath } from '../../room-elevation/test-room.ts';
import { fixture } from '../../testing/fixture.ts';
import { tileLookOf } from '../../testing/tile-look.ts';

const TILES = 'cov-tiling-300x600';

/** Koupelna 3000 × 2000; jižní líc (3000, bez otvorů) = plocha na stěně. */
function setup() {
  const f = fixture();
  const bath = testBath(f);
  const room = () => f.model.rooms[bath.roomId]!;
  const wall = () => roomSurfaces(f.model, room()).filter((s) => s.place === 'wall');
  const south = wall().find((s) => s.wallId !== bath.north && Math.abs((s.faceLength ?? 0) - 3000) < 1)!;
  const face = { roomId: bath.roomId, wallId: south.wallId!, side: south.side! };
  const faceZones = () =>
    coveringFaceZones.run(f.model, face) as {
      length: number;
      height: number;
      regions: { id: string; u0: number; u1: number; v0: number; v1: number; shape?: string }[];
    };
  const ofFace = () => wall().filter((s) => s.wallId === face.wallId && s.side === face.side);
  return { f, room, face, faceZones, ofFace, ...bath };
}

const area = (list: readonly { area: number }[]) => list.reduce((s, x) => s + x.area, 0);

describe('připomínky výkres obkladu 2026-12-07 / C: plochy na líci stěny (svislé dělení, obdélník)', () => {
  it('C1: svislé dělení = plocha od místa dělení ke konci líce na celou výšku; plocha líce se nezmění', () => {
    const { f, face, faceZones, ofFace } = setup();
    const before = area(ofFace());
    const [id] = f.run('covering.addRegion', { ...face, u0: 2000, u1: 3000, typeId: TILES });
    expect(id).toBe('p1');
    const z = faceZones();
    expect(z.regions).toEqual([
      expect.objectContaining({
        id: 'p1',
        u0: 2000,
        u1: 3000,
        v0: 0,
        v1: z.height,
      }),
    ]);
    expect(z.regions[0]!.shape).toBeUndefined();
    const region = ofFace().find((s) => s.region === 'p1')!;
    expect(region.typeId).toBe(TILES);
    expect(region.area).toBeCloseTo(1000 * z.height, -2);
    expect(area(ofFace())).toBeCloseTo(before, -2);
    // Zóny líce leží jen vlevo od dělení.
    for (const s of ofFace().filter((x) => x.zone !== undefined))
      for (const p of s.polygons) for (const q of p.outer) expect(q.x).toBeLessThanOrEqual(2000 + 1e-6);
  });

  it('C2: čtverec uprostřed stěny – vlastní typ, ze zón se vyřízne, výchozí typ = zóna ve středu', () => {
    const { f, face, ofFace } = setup();
    const tiled = () => area(ofFace().filter((s) => s.typeId === TILES && s.zone !== undefined));
    const zonesBefore = tiled();
    f.run('covering.addRegion', { ...face, u0: 1200, u1: 1800, v0: 900, v1: 1500 });
    const sq = ofFace().find((s) => s.region === 'p1')!;
    expect(sq.typeId).toBe(TILES); // střed 1200 mm leží v obkladu do 2100
    expect(sq.area).toBeCloseTo(600 * 600);
    expect(tiled()).toBeCloseTo(zonesBefore - 600 * 600);
    f.run('covering.updateRegion', { ...face, regionId: 'p1', typeId: 'cov-paint-white' });
    expect(ofFace().find((s) => s.region === 'p1')!.typeId).toBe('cov-paint-white');
  });

  it('C3: plocha navázaná na konec líce zůstane v koutě i po prodloužení stěny (základ 14)', () => {
    const { f, face, faceZones, walls } = setup();
    f.run('covering.addRegion', { ...face, u0: 2000, u1: 3000, typeId: TILES });
    const east = walls.find((id) => {
      const p = (f.model.elements[id] as unknown as { path: { start: { x: number }; end: { x: number } } })
        .path;
      return p.start.x > 2900 && p.end.x > 2900;
    })!;
    f.run('wall.move', { wallIds: [east], vector: vec(500, 0) });
    const z = faceZones();
    expect(z.length).toBeCloseTo(3500);
    const r = z.regions[0]!;
    expect(r.u1 - r.u0).toBeCloseTo(1000);
    expect(r.u0 === 0 || r.u1 === z.length).toBe(true);
  });

  it('C4: plocha má vlastní počátek spárořezu (covering.setOrigin s region); zóny se nehnou', () => {
    const { f, room, face } = setup();
    f.run('covering.addRegion', { ...face, u0: 1200, u1: 1800, v0: 900, v1: 1500, typeId: TILES });
    const key = `${face.wallId}:${face.side}#p1/p0`;
    const zoneOrigin = () =>
      roomTiling(f.model, room()).find((t) => t.surface.zone === 1 && t.surface.wallId === face.wallId)!
        .layout.origin;
    const before = zoneOrigin();
    const t0 = roomTiling(f.model, room()).find((t) => t.originKey === key)!;
    expect(t0.layout.anchor).toEqual({ x: 1200, y: 900 }); // od rohu plochy
    f.run('covering.setOrigin', {
      place: 'wall',
      ...face,
      region: 'p1',
      at: { x: 1350, y: 900 },
    });
    const t1 = roomTiling(f.model, room()).find((t) => t.originKey === key)!;
    // Na bod přijde křížení spár (od rohu: roh dlaždice minus půl spáry 2 mm).
    expect(t1.layout.cross).toEqual({ x: 1350, y: 900 });
    expect(zoneOrigin()).toEqual(before);
    expect(room().coverings?.tileOrigins?.[key]).toEqual({ x: 151, y: 1 });
    f.run('covering.removeRegion', { ...face, regionId: 'p1' });
    expect(Object.keys(room().coverings?.tileOrigins ?? {})).toEqual([]);
    expect(room().coverings?.divisions?.[`${face.wallId}:${face.side}`]).toBeUndefined();
  });

  it('C5: typ v ploše se počítá do použití typu, náhrada při smazání ho vymění, odkaz hlídá celistvost', () => {
    const { f, room, face } = setup();
    const [own] = f.run('coveringType.create', {
      name: 'Mozaika',
      kind: 'tiling',
      appearanceId: tileLookOf(f, { width: 50, height: 50, joint: 2 }),
      align: 'corner',
    });
    f.run('covering.addRegion', { ...face, u0: 0, u1: 900, typeId: own });
    expect(coveringTypeUsage(f.model, own!)).toBe(1);
    const r = replaceCoveringType(room(), own!, TILES);
    expect(r.coverings?.divisions?.[`${face.wallId}:${face.side}`]?.parts[0]?.typeId).toBe(TILES);
    const issues = modelIntegrity.run(f.model, {}).issues;
    expect(issues).toEqual([]);
  });

  it('C6: chybné zadání – nulová šířka, horní hrana pod spodní, stěna mimo místnost, neznámá plocha', () => {
    const { f, face, north } = setup();
    expect(() => f.run('covering.addRegion', { ...face, u0: 500, u1: 500 })).toThrow(/šířku/);
    expect(() => f.run('covering.addRegion', { ...face, u0: 0, u1: 500, v0: 900, v1: 800 })).toThrow(/Horní/);
    expect(() => f.run('covering.updateRegion', { ...face, regionId: 'p9', typeId: TILES })).toThrow(/p9/);
    const outside = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: vec(5000, 0), end: vec(6000, 0) },
    });
    expect(() =>
      f.run('covering.addRegion', { roomId: face.roomId, wallId: outside[0], side: 'ref', u0: 0, u1: 100 }),
    ).toThrow(/neohraničuje/);
    expect(north).toBeTruthy();
    // Obě hrany za koncem líce = nulová šířka po oříznutí (kontrola kroku C).
    expect(() => f.run('covering.addRegion', { ...face, u0: 3500, u1: 4000 })).toThrow(/šířku/);
    f.run('covering.addRegion', { ...face, u0: 0, u1: 500 });
    expect(() => f.run('covering.updateRegion', { ...face, regionId: 'p1', u0: 3200, u1: 3600 })).toThrow(
      /šířku/,
    );
  });

  it('C18: sokl pod překrytými plochami se odečte jen jednou; otvor se odečte jen v ploše, která ho kryje', () => {
    const { f, face, ofFace } = setup();
    const skirting = () => ofFace().find((s) => s.zone === 0)!;
    const full = skirting().length;
    f.run('covering.addRegion', { ...face, u0: 500, u1: 1500, v0: 0, v1: 1000 });
    f.run('covering.addRegion', { ...face, u0: 1000, u1: 2000, v0: 0, v1: 1000 });
    expect(skirting().length).toBeCloseTo(full - 1500);
    const p1 = ofFace().find((s) => s.region === 'p1')!;
    // Pozdější plocha p2 leží nahoře – spodní hrana p1 bez soklu jen tam, kde ji p2 nekryje.
    expect(p1.length).toBeCloseTo(500);
  });

  it('C19: nová plocha se stejným id jako smazaná nedostane její starý posun počátku', () => {
    const { f, face, room } = setup();
    f.run('covering.addRegion', { ...face, u0: 0, u1: 500 });
    f.run('covering.setOrigin', { ...face, place: 'wall', region: 'p1', offset: { x: 30, y: 0 } });
    f.run('covering.removeRegion', { ...face, regionId: 'p1' });
    f.run('covering.addRegion', { ...face, u0: 0, u1: 500 });
    expect(Object.keys(room().coverings?.tileOrigins ?? {})).toEqual([]);
  });

  it('C20: poškozená plocha v souboru výpočet neshodí; celistvost ji ohlásí (i dvě plochy se stejným id)', () => {
    const { f, face, room, ofFace } = setup();
    f.run('covering.addRegion', { ...face, u0: 0, u1: 500 });
    const key = `${face.wallId}:${face.side}`;
    const div = room().coverings!.divisions![key]!;
    const good = div.parts[0]!;
    const bad = { id: 'p2', typeId: null, cells: 'x' } as unknown as typeof good;
    const c = { ...room().coverings!, divisions: { [key]: { ...div, parts: [good, bad, good] } } };
    const model = { ...f.model, rooms: { ...f.model.rooms, [face.roomId]: { ...room(), coverings: c } } };
    expect(() => roomSurfaces(model, model.rooms[face.roomId]!)).not.toThrow();
    expect(ofFace().some((s) => s.region === 'p1')).toBe(true);
    const issues = (modelIntegrity.run(model, {}) as { issues: { kind: string; field: string }[] }).issues;
    expect(issues.filter((i) => i.kind === 'malformed').map((i) => i.field)).toEqual([
      `coverings.divisions.${key}.parts[1]`,
      `coverings.divisions.${key}.parts[2].id`,
    ]);
  });
});
