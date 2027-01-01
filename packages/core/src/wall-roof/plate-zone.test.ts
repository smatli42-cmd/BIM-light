// Akceptační list docs/navrh-podkrovi-detaily.md 1 „Co má vyjít“ (uživatel 1. 1. 2027 „Ano, u všech“): zeď
// omítka 15, zdivo 300, izolace 150; sklon 30°, krokve 200; pozednice 140 × 140, horní líc 1200, v ose zdiva;
// vnější líc zdiva ve výšce 1200 pod krokvemi.
import { describe, expect, it } from 'vitest';
import { roofPlateStrips } from './plate-zone.ts';
import { checkPlates } from '../check/plates.ts';
import { clipRect, difference, polygonsArea, rect, unionAll } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { roofWallJunction } from '../roof-overhang/walls.ts';
import { findRoof } from '../roof/queries.ts';
import { roofCut } from '../roof/section.ts';
import type { Roof } from '../roof/types.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { wallCut } from '../section/cut.ts';
import { ringsOf } from '../section/pieces.ts';
import type { SectionFrame } from '../section/frame.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';

const N = 'navrh-podkrovi-detaily 1 / zeď pod pozednicí';
const Y0 = 6000;

function house({
  type = 'Obvodová zateplená 465',
  plate = [140, 140] as [number, number] | null,
  core = 15,
} = {}) {
  const f = fixture();
  const walls = room(f, 10000, Y0);
  f.run('wall.setType', { wallIds: walls, typeId: f.type(type) });
  f.run('wall.setHeight', {
    wallIds: walls,
    height: { baseOffset: 0, top: { kind: 'height', value: 1000 } },
  });
  const edge = core + 300;
  const [roofId] = f.run('roof.create', {
    ...{
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      shape: 'gable',
      slope: 30,
      refOffset: 1200,
    },
    rect: { a: { x: -edge, y: -edge }, b: { x: 10000 + edge, y: Y0 + edge } },
  });
  const [left, top] = walls as [Id, Id, Id, Id];
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  const y = Y0 + core + 150;
  const addPlate = (size: [number, number], z = 1200, at = y, [x0, x1] = [-edge, 10000 + edge]) => {
    const [typeId] = f.run('beamType.create', { width: size[0], height: size[1] });
    const t = f.run('beam.create', {
      ...{ storeyId: f.storeyId, typeId, role: 'wallplate', vAlign: 'top' },
      ...{ start: { x: x0 as number, y: at, z }, end: { x: x1 as number, y: at, z } },
    });
    return t[0] as Id;
  };
  if (plate) addPlate(plate);
  return { f, top, left, roofId: roofId as Id, y, addPlate };
}

/** Řez kolmo na okapovou zeď: u = y. */
const across: SectionFrame = {
  origin: { x: 5000, y: 0 },
  right: { x: 0, y: 1 },
  look: { x: -1, y: 0 },
  length: 7000,
  depth: 0,
  parts: [{ u0: -1e6, u1: 1e6, d0: 0 }],
};

/** Nejvyšší bod řezaného materiálu v místě `y` podle názvu materiálu. */
function topAt(f: Fixture, id: Id, name: RegExp, y: number): number {
  const shapes = wallCut(f.model, f.wall(id), across, null)
    .filter((p) => name.test(f.model.materials[p.materialId]?.name ?? ''))
    .flatMap((p) => p.shapes);
  let top = -Infinity;
  for (const s of shapes)
    s.outer.forEach((p, i) => {
      const q = s.outer[(i + 1) % s.outer.length] as typeof p;
      if (Math.abs(p.x - q.x) < 1e-6 || y < Math.min(p.x, q.x) || y > Math.max(p.x, q.x)) return;
      top = Math.max(top, p.y + ((q.y - p.y) * (y - p.x)) / (q.x - p.x));
    });
  return top;
}
/** Objem na metr délky podle materiálu a dílu (uprostřed zdi, bez rohů): řez × 1 m. */
function perMetre(f: Fixture, id: Id, pick: (fn: string, name: string) => boolean): number {
  const pieces = wallCut(f.model, f.wall(id), across, null).filter((p) =>
    pick(p.fn ?? '', f.model.materials[p.materialId]?.name ?? ''),
  );
  return polygonsArea(pieces.flatMap((p) => p.shapes)) / 1e6;
}
const masonry = (f: Fixture, id: Id) => perMetre(f, id, (fn) => fn === 'core');
const insulation = (f: Fixture, id: Id) => perMetre(f, id, (fn) => fn === 'insulation');
const set = (f: Fixture, id: Id, p: object) => f.run('wall.setPlateDetail', { wallIds: [id], ...p });
const cutOf = (f: Fixture, id: Id) => JSON.stringify(wallCut(f.model, f.wall(id), across, null));
const ZDIVO = /Zdivo/;
const EPS = /EPS/;

describe(N, () => {
  it('1, 2: zdivo rovně na 1060 v celé šířce, izolace pod bednění 1344 až 1431', () => {
    const { f, top } = house();
    for (const y of [6016, 6090, 6165, 6240, 6314]) expect(topAt(f, top, ZDIVO, y)).toBeCloseTo(1060, 3);
    expect(topAt(f, top, EPS, 6464.999)).toBeCloseTo(1344, -0.3);
    expect(topAt(f, top, EPS, 6315.001)).toBeCloseTo(1431, -0.3);
    // Výplň kolem pozednice až ke krokvím, v pozednici nic.
    expect(topAt(f, top, EPS, 6016)).toBeCloseTo(1372, -0.5);
  });

  it('3: na metr ubude 0,036 m³ zdiva, přibude 0,035 m³ izolace, výplň má 0,048 m³', () => {
    const { f, top } = house();
    const now = { m: masonry(f, top), i: insulation(f, top) };
    set(f, top, { fill: false });
    const facade = insulation(f, top);
    expect(now.i - facade).toBeCloseTo(0.048, 3);
    set(f, top, { core: 'slope' });
    expect(masonry(f, top) - now.m).toBeCloseTo(0.036, 3);
    expect(facade - insulation(f, top)).toBeCloseTo(0.035, 3);
  });

  it('3: výplň má ve výkazu vlastní položku a objem zdi sedí s tělesy', () => {
    const { f, top } = house();
    const q = wallQuantities(f.model, f.wall(top), 0);
    const fill = q.layers.filter((l) => l.part === 'plateFill');
    expect(fill).toHaveLength(1);
    expect(fill[0]?.volume).toBeCloseTo(0.048 * 10.3, 1);
    expect(q.layers.reduce((s, l) => s + l.volume, 0)).toBeCloseTo(q.volume, 6);
    expect(wallSolids(f.model, f.wall(top))).toHaveLength(4);
  });

  it('4: pozednice vysoká 160: zdivo 1040, izolace beze změny', () => {
    const { f, top } = house({ plate: [140, 160] });
    expect(topAt(f, top, ZDIVO, 6020)).toBeCloseTo(1040, 3);
    expect(topAt(f, top, EPS, 6464.999)).toBeCloseTo(1344, -0.3);
  });

  it('5: zeď bez izolace: zdivo rovně na 1060, nad ním výplň z minerální vaty ke krokvím', () => {
    const { f, top } = house({ type: 'Zdivo 300', core: 0 });
    for (const y of [6001, 6150, 6299]) expect(topAt(f, top, ZDIVO, y)).toBeCloseTo(1060, 3);
    expect(topAt(f, top, /[Mm]inerální/, 6299.999)).toBeCloseTo(1200, 1);
  });

  it('6: štítová zeď a zeď bez pozednice beze změny', () => {
    const free = house({ plate: null });
    expect(topAt(free.f, free.top, ZDIVO, 6020)).toBeGreaterThan(1300);
    const before = wallQuantities(free.f.model, free.f.wall(free.left), 0);
    const core = (q: typeof before) => q.layers.find((l) => l.span.layer.function === 'core')?.volume;
    const { f, left } = house();
    const gable = wallQuantities(f.model, f.wall(left), 0);
    expect(gable.layers.some((l) => l.part)).toBe(false);
    expect(Math.abs((core(gable) ?? 0) - (core(before) ?? 0))).toBeLessThan(0.05);
  });

  it('7: nosná vrstva ke sklonu vrátí dnešní obrázek; volba se dá vrátit a je jedním krokem Zpět', () => {
    const { f, top } = house();
    const now = cutOf(f, top);
    set(f, top, { core: 'slope' });
    expect(topAt(f, top, ZDIVO, 6016)).toBeCloseTo(1372, -0.5);
    expect(topAt(f, top, ZDIVO, 6314.999)).toBeCloseTo(1200, 1);
    expect(topAt(f, top, ZDIVO, 6165)).toBeCloseTo(1060, 3);
    expect(topAt(f, top, EPS, 6464.999)).toBeCloseTo(1113, -0.3);
    set(f, top, { core: 'flat' });
    expect(cutOf(f, top)).toBe(now);
    expect(f.wall(top)).not.toHaveProperty('plateDetail');
  });

  it('pod krokve: izolace končí na 1113 a 1200, zdivo zůstane rovně', () => {
    const { f, top } = house();
    set(f, top, { outer: 'rafters' });
    expect(topAt(f, top, EPS, 6464.999)).toBeCloseTo(1113, -0.3);
    expect(topAt(f, top, ZDIVO, 6020)).toBeCloseTo(1060, 3);
  });

  it('krokev v přesahu začne až před izolací, zdivo s krokví se v řezu nepřekrývá', () => {
    const { f, top, roofId } = house();
    const rafters = () => {
      const r = findRoof(f.model, roofId);
      const j = r && roofWallJunction(f.model, r);
      return roofCut(f.model, r as Roof, across, null).filter((p) => p.layer === j?.first);
    };
    const over = (): number => {
      const ins = wallCut(f.model, f.wall(top), across, null).flatMap((p) => p.shapes);
      const own = rafters().flatMap((p) => p.shapes);
      return polygonsArea(own) - polygonsArea(difference(own, ringsOf(ins)));
    };
    expect(rafters().length).toBeGreaterThan(0);
    expect(over()).toBeLessThan(200);
  });
});

describe(`${N}: roh pod štítem`, () => {
  /** Řez podél okapové zdi v ose její izolace: u = x. */
  const along: SectionFrame = {
    ...across,
    origin: { x: 0, y: 6390 },
    right: { x: 1, y: 0 },
    look: { x: 0, y: 1 },
  };
  const parts = (f: Fixture, ids: Id[], core: boolean) =>
    ids
      .flatMap((id) => wallCut(f.model, f.wall(id), along, null))
      .filter((p) => (p.fn === 'core') === core)
      .flatMap((p) => p.shapes);

  const corner = (from: number, to: number) => {
    const h = house({ plate: null });
    h.addPlate([140, 140], 1200, h.y, [from, to]);
    return h;
  };

  it.each([
    ['o štít', 0, 10000],
    ['přes štít', -315, 10315],
  ])(
    'pozednice končí %s: na fasádě je jen izolace až pod bednění, bez díry a zdiva štítu',
    (_n, from, to) => {
      const { f, top, left } = corner(from, to);
      expect(parts(f, [top, left], true)).toEqual([]);
      const own = parts(f, [top, left], false);
      // Od vnějšího líce štítu (x = −465) po x = 1000, výška pod bedněním v ose izolace 1387,6.
      const near = own.flatMap((s) => clipRect([s], rect(-500, 0, 1000, 3000)));
      expect(polygonsArea(unionAll([], near)) / 1e6).toBeCloseTo((1465 * 1387.6) / 1e6, 2);
      expect(polygonsArea(near) - polygonsArea(unionAll([], near))).toBeLessThan(500);
    },
  );

  it('ke sklonu: roh jako dosud, štít jde nad korunou přes celou tloušťku', () => {
    const { f, top, left } = corner(0, 10000);
    set(f, top, { core: 'slope' });
    expect(parts(f, [left], true).length).toBeGreaterThan(0);
  });
});

describe(`${N}: otvory a konce`, () => {
  const fillTop = (f: Fixture, id: Id) =>
    wallQuantities(f.model, f.wall(id), 0).layers.find((l) => l.part)?.volume ?? 0;

  it('okno nad korunu zdiva vyřízne výplň v řezu, 3D i výkazu stejně a ze zdiva jen jeho část', () => {
    const { f, top } = house();
    f.run('wall.setHeight', {
      wallIds: [top],
      height: { baseOffset: 0, top: { kind: 'height', value: 1300 } },
    });
    const full = { fill: fillTop(f, top), core: wallQuantities(f.model, f.wall(top), 0) };
    f.run('opening.create', {
      ...{ wallId: top, kind: 'through', offset: 4000, width: 2000 },
      ...{ height: 700, sill: 500 },
    });
    const box = { x0: 4500, x1: 5500 };
    const q = wallQuantities(f.model, f.wall(top), 0);
    // Výplň mezi 1060 a 1200: vedle pozednice 2 × 80 mm široká (v pozednici nic), okno široké 2 m.
    expect(full.fill - fillTop(f, top)).toBeCloseTo(2 * 0.16 * 0.14, 3);
    const core = (x: typeof q) => x.layers.find((l) => l.span.layer.function === 'core')?.volume ?? 0;
    expect(core(full.core) - core(q)).toBeCloseTo(2 * 0.3 * 0.56, 3);
    const inHole = wallSolids(f.model, f.wall(top)).flatMap((s) => {
      const pts = s.mesh ?? [];
      const hit: number[] = [];
      for (let i = 0; i < pts.length; i += 9) {
        const mid = (k: number) =>
          ((pts[i + k] as number) + (pts[i + k + 3] as number) + (pts[i + k + 6] as number)) / 3;
        if (mid(0) > box.x0 && mid(0) < box.x1 && mid(2) > 1061 && mid(2) < 1150) hit.push(mid(2));
      }
      return hit;
    });
    expect(inHole).toEqual([]);
  });

  it('přerušená nadezdívka (prázdný otvor na celou výšku, čelo vikýře) nenechá nad sebou ani výplň', () => {
    const { f, top } = house();
    const before = fillTop(f, top);
    f.run('opening.create', {
      wallId: top,
      kind: 'through',
      offset: 4000,
      width: 2000,
      height: 1000,
      sill: 0,
    });
    expect(before - fillTop(f, top)).toBeCloseTo(2 * 0.0484, 3);
  });

  it('pozednice přečnívající za štít neubere krokve tam, kde zeď není', () => {
    const h = house({ plate: null });
    h.addPlate([140, 140], 1200, h.y, [-1200, 11200]);
    const roof = findRoof(h.f.model, h.roofId) as Roof;
    const xs = roofPlateStrips(h.f.model, roof).flatMap((r) => r.map((p) => p.x));
    expect(Math.min(...xs)).toBeCloseTo(-465, 0);
    expect(Math.max(...xs)).toBeCloseTo(10465, 0);
  });

  it('volba jen na jednom ze dvou navazujících úseků platí jen pro něj', () => {
    const { f, top } = house();
    const [other] = f.run('wall.split', { wallId: top, point: { x: 3000, y: 6000 } });
    const at5 = [top, other as Id].find((id) => wallCut(f.model, f.wall(id), across, null).length) as Id;
    set(f, at5, { outer: 'rafters' });
    expect(topAt(f, at5, EPS, 6464.999)).toBeCloseTo(1113, -0.3);
  });
});

describe(`${N}: upozornění`, () => {
  const kinds = (f: Fixture) => checkPlates(f.model).map((i) => i.kind);
  it('pozednice mimo nosnou vrstvu', () => {
    const { f, top, addPlate } = house({ plate: null });
    addPlate([100, 100], 1150, 6400);
    expect(kinds(f)).toEqual(['plateOutsideCore']);
    expect(topAt(f, top, ZDIVO, 6020)).toBeGreaterThan(1300);
  });

  it('dvě pozednice v různé výšce: platí nižší', () => {
    const { f, top, addPlate, y } = house({ plate: null });
    addPlate([100, 100], 1200, y - 60);
    expect(kinds(f)).toEqual([]);
    addPlate([100, 140], 1200, y + 60);
    expect(kinds(f)).toEqual(['plateHeights']);
    expect(topAt(f, top, ZDIVO, 6020)).toBeCloseTo(1060, 3);
  });
});
