// Nálezy revize 2026-12-24 u povrchů (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { wallSection } from '../wall/queries.ts';
import { roomSurfaces } from './surfaces.ts';
import { roomTiling } from './tiles.ts';

describe('RV-76', () => {
  // Podhled na šikminách pod dvěma překrytými střechami (stejná scéna jako RV-60, tam opravená výměra místnosti).

  it('revize 12-24 RV-76: podhled pod dvěma překrytými střechami se nepočítá dvakrát (průmět = plocha místnosti)', () => {
    const f = fixture();
    room(f, 8000, 6000);
    const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    const roof = (a: [number, number], b: [number, number]) =>
      f.run('roof.create', {
        storeyId: f.storeyId,
        typeId: 'roof-type-tiles-240',
        rect: { a: vec(...a), b: vec(...b) },
        shape: 'gable',
        slope: 45,
        overhang: 0,
        refOffset: 1500,
      });
    // Průmět do půdorysu (m²): rovný strop + šikmina × cos 45°.
    const plan = () =>
      roomSurfaces(f.model, f.model.rooms[r!]!).reduce(
        (s, x) => s + (x.place === 'ceiling' ? x.area : x.place === 'slope' ? x.area * Math.SQRT1_2 : 0),
        0,
      ) / 1e6;
    expect(plan()).toBeCloseTo(48, 1);
    roof([0, 0], [8000, 6000]);
    expect(plan()).toBeCloseTo(48, 1);
    roof([2000, -2000], [6000, 8000]);
    expect(plan()).toBeCloseTo(48, 1);
  });
});

describe('RV-77', () => {
  // Ostění okna v lichoběžníkové stěně: hloubka se bere z tloušťky na začátku stěny místo v místě okna.

  it('revize 12-24 RV-77: ostění ve stěně s proměnnou tloušťkou je hluboké půl tloušťky v místě okna', () => {
    const f = fixture();
    const w = room(f, 4000, 3000);
    const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    f.run('wall.setTaper', { wallId: w[1], thicknessStart: 600, thicknessEnd: 300 });
    f.run('opening.create', { wallId: w[1], offset: 2900, width: 1000 });
    const local = wallSection(f.model, f.wall(w[1]), undefined, 3400 / 4000).thickness;
    expect(local).toBeCloseTo(345, 3);
    const jambs = roomSurfaces(f.model, f.model.rooms[r!]!).filter((s) => s.place === 'jamb');
    expect(jambs).toHaveLength(4);
    // Obvod okna 2 × (1000 + 1500) × půl tloušťky 172,5.
    const area = jambs.reduce((s, x) => s + x.area, 0) / 1e6;
    expect(area).toBeCloseTo((5000 * local) / 2 / 1e6, 1);
  });
});

describe('RV-79', () => {
  // Příčka dotažená k oknu: nadpraží a parapet se počítají celou šířkou okna v obou místnostech.

  it('revize 12-24 RV-79: nadpraží okna rozděleného příčkou se do obou místností nezapočítá celé dvakrát', () => {
    const f = fixture();
    const w = room(f, 8000, 3000);
    f.run('opening.create', { wallId: w[1], offset: 3500, width: 1000 });
    const p = f.line(vec(4000, 0), vec(4000, 3000), { typeId: f.type('Příčka 125') });
    f.run('wall.connect', { wallId: p, end: 'end', toWallId: w[1], at: 'ATPATH' });
    f.run('wall.connect', { wallId: p, end: 'start', toWallId: w[3], at: 'ATPATH' });
    const head = [1000, 7000].reduce((sum, x) => {
      const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(x, 1500) });
      const own = roomSurfaces(f.model, f.model.rooms[r!]!).filter((s) => s.jambPart === 'head');
      return sum + own.reduce((s, q) => s + q.area, 0);
    }, 0);
    // Okno 1000 × půl tloušťky 150 = 0,15 m² (bez příčky jen 0,131 m²).
    expect(head / 1e6).toBeLessThanOrEqual(0.15);
  });
});

describe('RV-81', () => {
  // Spáry přes roh: covering.setOrigin › offset na jiné než hlavní stěně ohlásí hotovo a nic nezmění.

  it('revize 12-24 RV-81: se spárami přes roh posune offset kterékoli stěny celý pás (nebo se příkaz odmítne)', () => {
    for (const i of [0, 1, 2, 3]) {
      const f = fixture();
      const w = room(f, 4000, 3000);
      const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
      const tile = Object.values(f.model.coveringTypes).find((x) => x.kind === 'tiling')!.id;
      f.run('covering.assign', { roomId: r, place: 'walls', typeId: tile });
      f.run('covering.setTileWrap', { roomId: r, wrap: true });
      const joints = () =>
        JSON.stringify(roomTiling(f.model, f.model.rooms[r!]!).map((t) => t.layout.joints));
      const before = joints();
      const p = { roomId: r, place: 'wall', wallId: w[i], side: 'ref', offset: { x: 50, y: 40 } };
      const done = f.editor.execute('covering.setOrigin', p).ok;
      expect.soft(done && joints() === before, `stěna ${i}: hotovo beze změny`).toBe(false);
    }
  });
});

describe('RV-82', () => {
  // Plocha „ke stropu“ bez typu dostane typ spodní zóny, ne zóny ve svém středu (popis covering.addRegion).

  it('revize 12-24 RV-82: plocha bez typu dostane typ zóny ve svém středu i s horní hranou „ke stropu“', () => {
    const f = fixture();
    const w = room(f, 4000, 3000);
    const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    const type = (kind: string) => Object.values(f.model.coveringTypes).find((x) => x.kind === kind)!.id;
    const [tile, paint] = [type('tiling'), type('paint')];
    const zones = [
      { typeId: tile, top: 600 },
      { typeId: paint, top: null },
    ];
    f.run('covering.setZones', { roomId: r, zones });
    const part = (wallId: string, v: Record<string, unknown>) => {
      f.run('covering.addRegion', { roomId: r, wallId, side: 'ref', u0: 500, u1: 1500, ...v });
      return f.model.rooms[r!]!.coverings!.divisions![`${wallId}:ref`]!.parts[0]!.typeId;
    };
    expect(part(w[1], { v0: 0, v1: 2500 })).toBe(paint);
    expect(part(w[0], {})).toBe(paint);
  });
});
