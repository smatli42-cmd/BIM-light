// Nálezy revize 2026-12-24 u trámů (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { beamSolid } from './geometry.ts';
import { type Wall } from '../wall/types.ts';
import { wallPlateAxis } from './place.ts';
import { type Beam } from './types.ts';

type F = ReturnType<typeof fixture>;
const beams = (f: F, role?: string) =>
  Object.values(f.model.elements).filter(
    (e): e is Beam => e.category === 'beam' && (!role || e.role === role),
  );
const absZ = (f: F, b: Beam) => b.start.z + (f.model.storeys[b.storeyId]?.elevation ?? 0);
const gable = (f: F, extra: Record<string, unknown> = {}) =>
  f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    overhang: 500,
    refOffset: 4000,
    ...extra,
  })[0] as string;

describe('RV-90', () => {
  // beam.setCollar: dva páry kleštin mezi stejnými krokvemi (dolní a horní).

  it('revize 12-24 RV-90: setCollar horního páru změní obě jeho fošny a dolní pár nechá', () => {
    const f = fixture();
    const r = (x0: number, x1: number) =>
      f.run('beam.create', {
        storeyId: f.storeyId,
        role: 'rafter',
        start: { x: x0, y: 0, z: 0 },
        end: { x: x1, y: 0, z: 4000 },
      })[0] as string;
    const ids = [r(0, 4000), r(8000, 4000)];
    const lo = f.run('beam.collarPair', { rafterIds: ids, z: 1000 });
    const hi = f.run('beam.collarPair', { rafterIds: ids, z: 2500 });
    f.run('beam.setCollar', { beamIds: [hi[0]], z: 3000 });
    const z = (x: readonly string[]) => x.map((id) => (f.model.elements[id] as Beam).start.z);
    expect([z(lo), z(hi)]).toEqual([
      [1000, 1000],
      [3000, 3000],
    ]);
  });
});

describe('RV-91', () => {
  // beam.inSection: kleština tažená v řezu, když aktivní podlaží není podlaží krokví.

  it('revize 12-24 RV-91: kleština v řezu leží ve výšce, kde se táhla, i když krokve patří jinému podlaží', () => {
    const f = fixture();
    const [s2] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const r = (x0: number, x1: number) =>
      f.run('beam.create', {
        storeyId: s2,
        role: 'rafter',
        start: { x: x0, y: 0, z: 0 },
        end: { x: x1, y: 0, z: 4000 },
      })[0] as string;
    r(0, 4000);
    r(8000, 4000);
    const [sec] = f.run('section.create', { start: { x: -1000, y: 0 }, end: { x: 9000, y: 0 } });
    // Skutečná výška +3,500 = 500 nad 2.NP; krokve mají v ní osu x = 500 a 7500.
    const made = f.run('beam.inSection', {
      sectionId: sec,
      storeyId: f.storeyId,
      role: 'collar',
      a: { u: 1500, z: 3500 },
      b: { u: 8500, z: 3500 },
    });
    expect(made).toHaveLength(2);
    expect(made.map((id) => absZ(f, f.model.elements[id] as Beam))).toEqual([3500, 3500]);
  });
});

describe('RV-92', () => {
  // Ruční výměna a kleština mezi krokvemi krovu po změně podlaží střechy.

  it('revize 12-24 RV-92: ruční výměna mezi krokvemi krovu jde s krokvemi, i když střecha změní podlaží', () => {
    const f = fixture();
    const [s2] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const roofId = gable(f);
    f.run('roofFrame.create', { roofId, collars: false });
    const rs = beams(f, 'rafter')
      .filter((b) => b.start.y < 0 && b.start.x > 3000)
      .sort((a, b) => a.start.x - b.start.x);
    const [t] = f.run('beam.trimmer', {
      rafterIds: [rs[0]!.id, rs[1]!.id],
      at: { x: rs[0]!.start.x, y: 2000 },
    });
    const [c] = f.run('beam.collarPair', {
      rafterIds: [
        rs[0]!.id,
        beams(f, 'rafter').find((b) => b.start.y > 8000 && Math.abs(b.start.x - rs[0]!.start.x) < 1)!.id,
      ],
      z: 6000,
    });
    const z = () => [t, c].map((id) => Math.round(absZ(f, f.model.elements[id!] as Beam)));
    const before = z();
    f.run('roof.setStorey', { roofIds: [roofId], storeyId: s2, keepElevation: true });
    // Přepočet umístění proběhne při dalším příkazu (jakémkoli).
    f.run('storey.update', { storeyId: s2, name: 'Podkroví' });
    f.line({ x: 0, y: -5000 }, { x: 3000, y: -5000 });
    expect(z()).toEqual(before);
  });
});

describe('RV-93', () => {
  // Pozednice „k vnějšímu líci“ u domu do L.

  it('revize 12-24 RV-93: dům do L: pozednice k vnějšímu líci leží u vnějšího líce i ve vnitřním rohu', () => {
    const f = fixture();
    const p = [
      [0, 0],
      [10000, 0],
      [10000, 4000],
      [4000, 4000],
      [4000, 10000],
      [0, 10000],
    ].map(([x, y]) => ({ x: x!, y: y! }));
    const ids = p.map((a, i) => f.line(a, p[(i + 1) % 6]!));
    // Zeď 3: y = 4000, x 10000 → 4000; dům je pod ní (y < 4000), venku y > 4000.
    const mk = (align: string) => {
      const [id] = f.run('beam.onWall', { wallIds: [ids[2]], align });
      return f.model.elements[id!] as Beam;
    };
    const [out, inn] = [mk('outer'), mk('inner')];
    expect(out.start.y).toBeGreaterThan(inn.start.y);
  });
});

describe('RV-98', () => {
  // Sloupek: spodek na desce pod bodem – ne na podhledu / stropu nad ním.

  it('revize 12-24 RV-98: sloupek stojí na podlaze, i když je v podlaží dřív nakreslený strop podkroví nad ním', () => {
    const f = fixture();
    const types = Object.values(f.model.slabTypes);
    const s = types.find((t) => t.slabFunction === 'structure')!.id;
    const rect = { a: { x: 0, y: 0 }, b: { x: 6000, y: 6000 } };
    f.run('slab.create', { storeyId: f.storeyId, typeId: s, rect, slabFunction: 'ceiling' });
    f.run('slab.create', { storeyId: f.storeyId, typeId: s, rect, topOffset: 0 });
    const [id] = f.run('beam.post', { storeyId: f.storeyId, point: { x: 3000, y: 3000 }, height: 2400 });
    const zs = beamSolid(f.model, f.model.elements[id!] as Beam)
      .faces.flat()
      .map((q) => q.z);
    expect([Math.min(...zs), Math.max(...zs)].map(Math.round)).toEqual([0, 2400]);
  });
});

describe('RV-99', () => {
  // Pásek u obdélníkového sloupku: výška napojení na skutečném líci.

  it('revize 12-24 RV-99: sloupek 100/200, vaznice po y: spodní hrana pásku je na líci sloupku ve výšce 1800', () => {
    const f = fixture();
    const [t] = f.run('beamType.create', { width: 100, height: 200 });
    const [post] = f.run('beam.create', {
      storeyId: f.storeyId,
      role: 'post',
      typeId: t,
      start: { x: 0, y: 0, z: 0 },
      end: { x: 0, y: 0, z: 2600 },
    });
    const [purlin] = f.run('beam.create', {
      storeyId: f.storeyId,
      role: 'purlin',
      vAlign: 'bottom',
      start: { x: 0, y: -3000, z: 2600 },
      end: { x: 0, y: 3000, z: 2600 },
    });
    const [id] = f.run('beam.brace', { postId: post, purlinId: purlin, footHeight: 1800, angle: 45 });
    const pts = beamSolid(f.model, f.model.elements[id!] as Beam).faces.flat();
    const face = Math.max(
      ...beamSolid(f.model, f.model.elements[post!] as Beam)
        .faces.flat()
        .map((p) => p.y),
    );
    const low = Math.min(...pts.filter((p) => Math.abs(p.y - face) < 1).map((p) => p.z));
    expect([face, Math.round(low)]).toEqual([100, 1800]);
  });
});

describe('RV-100', () => {
  // Změna zarovnání osy u trámu s uloženým umístěním: těleso má zůstat (STAV-krov-s4 S4a).

  const box = (f: F, id: string) => {
    const ps = beamSolid(f.model, f.model.elements[id] as Beam).faces.flat();
    return (['x', 'y', 'z'] as const).map((k) => [
      Math.round(Math.min(...ps.map((p) => p[k]))),
      Math.round(Math.max(...ps.map((p) => p[k]))),
    ]);
  };
  it('revize 12-24 RV-100: pozednice na zdi: zarovnání vlevo těleso neposune', () => {
    const f = fixture();
    const w = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const [id] = f.run('beam.onWall', { wallIds: [w] });
    const before = box(f, id!);
    f.run('beam.update', { beamIds: [id], hAlign: 'left' });
    expect(box(f, id!)).toEqual(before);
  });
  it('revize 12-24 RV-100: výměna: zarovnání na horní líc těleso neposune', () => {
    const f = fixture();
    const r = (x: number) =>
      f.run('beam.create', {
        storeyId: f.storeyId,
        role: 'rafter',
        vAlign: 'bottom',
        start: { x, y: 0, z: 0 },
        end: { x, y: 4000, z: 4000 },
      })[0] as string;
    const [id] = f.run('beam.trimmer', { rafterIds: [r(0), r(1000)], at: { x: 0, y: 2000 } });
    const before = box(f, id!);
    f.run('beam.update', { beamIds: [id], vAlign: 'top' });
    expect(box(f, id!)).toEqual(before);
  });
});

describe('RV-102', () => {
  // beam.move copy: kopie pásku se má v cíli uvolnit (pravidla-interakce, přesun a kopie 7) jako u selection.copy.

  function setup() {
    const f = fixture();
    const mk = (p: Record<string, unknown>) =>
      f.run('beam.create', { storeyId: f.storeyId, ...p })[0] as string;
    const post = mk({ role: 'post', start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 0, z: 2600 } });
    const purlin = mk({
      role: 'purlin',
      vAlign: 'bottom',
      start: { x: -3000, y: 0, z: 2600 },
      end: { x: 3000, y: 0, z: 2600 },
    });
    const [brace] = f.run('beam.brace', { postId: post, purlinId: purlin });
    const box = (id: string) => {
      const ps = beamSolid(f.model, f.model.elements[id] as Beam).faces.flat();
      return (['x', 'y', 'z'] as const).map((k) =>
        [Math.min(...ps.map((p) => p[k])), Math.max(...ps.map((p) => p[k]))].map(Math.round),
      );
    };
    return { f, purlin, brace: brace as string, box };
  }
  it('revize 12-24 RV-102: pravidla-interakce / přesun a kopie 7: kopie příkazem beam.move dopadne stejně jako selection.copy', () => {
    const run = (cmd: string, params: (id: string) => unknown) => {
      const s = setup();
      const [c] = s.f.run(cmd, params(s.brace));
      const b = s.f.model.elements[c!] as Beam;
      return { box: s.box(c!), startCut: b.startCut ?? null, endCut: b.endCut ?? null };
    };
    const vector = { x: 1500, y: 4000, z: 0 };
    expect(run('beam.move', (id) => ({ beamIds: [id], vector, copy: true }))).toEqual(
      run('selection.copy', (id) => ({ beamIds: [id], vector })),
    );
  });
});

it('revize 12-24 RV-93: vadná cizí stěna v podlaží nezastaví přepočet pozednice', () => {
  const f = fixture();
  const w = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
  const bad = f.line({ x: 0, y: 9000 }, { x: 6000, y: 9000 });
  const broken = { ...f.model.elements[bad]!, typeId: 'neexistuje' } as Wall;
  const m = { ...f.model, elements: { ...f.model.elements, [bad]: broken } };
  expect(() => wallPlateAxis(m, w, 'outer', 140)).not.toThrow();
});
