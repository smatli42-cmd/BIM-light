// Nálezy revize 2026-12-24 u generátoru krovu (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { beamSolid } from '../beam/geometry.ts';
import { allBeams } from '../beam/queries.ts';
import { type Beam } from '../beam/types.ts';
import { type Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { roofCut } from '../roof/section.ts';
import { type Roof } from '../roof/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { trussCut } from './drawings.ts';

type F = ReturnType<typeof fixture>;
const beams = (f: F, role?: string) =>
  Object.values(f.model.elements).filter(
    (e): e is Beam => e.category === 'beam' && (!role || e.role === role),
  );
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

describe('RV-88', () => {
  // Zamčená / smazaná celá krokev a nové střešní okno: kusy .d a .h.
  /** Dvojice krokví, jejichž půdorysy se překrývají o víc než 5 mm šířky a 300 mm délky. */
  function trimmedOverlaps(m: Model, role = 'rafter') {
    const main = Object.values(m.roofFrames).find((x) => !m.elements[x.roofId]?.generator)?.id;
    const bs = allBeams(m)
      .filter((b) => b.role === role && b.generator?.generatorId === main)
      .map((b) => {
        const ps = beamSolid(m, b).faces.flat();
        const xs = ps.map((p) => p.x),
          ys = ps.map((p) => p.y);
        return {
          k: b.generator?.key ?? b.id,
          lock: !!b.generator?.locked,
          x0: Math.min(...xs),
          x1: Math.max(...xs),
          y0: Math.min(...ys),
          y1: Math.max(...ys),
        };
      });
    const lim = role === 'rafter' ? [5, 100] : [100, 5];
    return bs.flatMap((a, i) =>
      bs
        .slice(i + 1)
        .filter(
          (b) =>
            Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > lim[0]! &&
            Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > lim[1]!,
        )
        .map(
          (b) =>
            `${a.k}${a.lock ? '*' : ''} [${[a.x0, a.x1, a.y0, a.y1].map(Math.round)}] × ${b.k}${b.lock ? '*' : ''} [${[b.x0, b.x1, b.y0, b.y1].map(Math.round)}]`,
        ),
    );
  }

  const setup = () => {
    const f = fixture();
    const roofId = gable(f);
    f.run('roofFrame.create', { roofId, collars: false });
    const r = beams(f, 'rafter').find((b) => b.start.y < 0 && b.start.x > 4000 && b.start.x < 6000)!;
    return {
      f,
      roofId,
      r,
      win: (sill: number) =>
        f.run('roofWindow.place', { roofId, edge: 0, template: 'stresni-kyvne-78x118', sill, s: r.start.x }),
    };
  };
  it('revize 12-24 RV-88: zamčená krokev: po vložení okna nevzniknou přes ni nové kusy', () => {
    const { f, r, win } = setup();
    f.run('beam.update', { beamIds: [r.id], typeId: beams(f, 'wallplate')[0]!.typeId });
    win(5500);
    expect(trimmedOverlaps(f.model)).toEqual([]);
  });
  it('revize 12-24 RV-88: smazaná krokev se po vložení okna nevrátí', () => {
    const { f, r, win } = setup();
    f.run('selection.delete', { beamIds: [r.id] });
    win(5500);
    expect(
      beams(f, 'rafter')
        .filter((b) => b.start.y < 4000 && Math.abs(b.start.x - r.start.x) < 200)
        .map((b) => b.generator?.key),
    ).toEqual([]);
  });
  it('revize 12-24 RV-88: zamčený horní kus: druhé okno nad prvním nevytvoří kus přes něj', () => {
    const { f, r, win } = setup();
    win(5000);
    const h = beams(f, 'rafter').find((b) => b.generator?.key?.endsWith('.h') && b.start.y < 4000)!;
    f.run('beam.update', { beamIds: [h.id], typeId: beams(f, 'wallplate')[0]!.typeId });
    win(6600);
    void r;
    expect(trimmedOverlaps(f.model)).toEqual([]);
  });
  it('revize 12-24 RV-88: zamčená pozednice: vikýř ve fasádě přes ni nevytvoří nové kusy', () => {
    const { f, roofId } = setup();
    const w = beams(f, 'wallplate').find((b) => b.start.y < 1)!;
    f.run('beam.update', { beamIds: [w.id], typeId: beams(f, 'rafter')[0]!.typeId });
    f.run('dormer.create', {
      roofId,
      edge: 0,
      along: 6000,
      front: 'facade',
      eaveDistance: 0,
      frontBase: 3000,
      width: 2000,
      window: false,
    });
    expect(trimmedOverlaps(f.model, 'wallplate')).toEqual([]);
  });
});

describe('RV-89', () => {
  // Klíče otvorů v krovu = pořadí otvoru: zámek krokve přeskočí k jinému oknu.
  /** Dvojice krokví, jejichž půdorysy se překrývají o víc než 5 mm šířky a 300 mm délky. */
  function trimmedOverlaps(m: Model, role = 'rafter') {
    const main = Object.values(m.roofFrames).find((x) => !m.elements[x.roofId]?.generator)?.id;
    const bs = allBeams(m)
      .filter((b) => b.role === role && b.generator?.generatorId === main)
      .map((b) => {
        const ps = beamSolid(m, b).faces.flat();
        const xs = ps.map((p) => p.x),
          ys = ps.map((p) => p.y);
        return {
          k: b.generator?.key ?? b.id,
          lock: !!b.generator?.locked,
          x0: Math.min(...xs),
          x1: Math.max(...xs),
          y0: Math.min(...ys),
          y1: Math.max(...ys),
        };
      });
    const lim = role === 'rafter' ? [5, 100] : [100, 5];
    return bs.flatMap((a, i) =>
      bs
        .slice(i + 1)
        .filter(
          (b) =>
            Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > lim[0]! &&
            Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > lim[1]!,
        )
        .map(
          (b) =>
            `${a.k}${a.lock ? '*' : ''} [${[a.x0, a.x1, a.y0, a.y1].map(Math.round)}] × ${b.k}${b.lock ? '*' : ''} [${[b.x0, b.x1, b.y0, b.y1].map(Math.round)}]`,
        ),
    );
  }

  it('revize 12-24 RV-89: smazání prvního okna nepřehodí zamčenou krajní krokev druhého okna', () => {
    const f = fixture();
    const roofId = gable(f);
    f.run('roofFrame.create', { roofId, collars: false });
    const p = { roofId, edge: 0, template: 'stresni-kyvne-78x118', sill: 5500 };
    const [w1] = f.run('roofWindow.place', { ...p, s: 3000 });
    f.run('roofWindow.place', { ...p, s: 8000 });
    const side = beams(f, 'rafter').find(
      (b) => /:x0\..*a$/.test(b.generator?.key ?? '') && b.start.x > 5000,
    )!;
    f.run('beam.update', { beamIds: [side.id], typeId: beams(f, 'wallplate')[0]!.typeId });
    f.run('selection.delete', { slabOpeningIds: [w1] });
    // U zbylého okna smí být vlevo jen jedna krokev – ta zamčená.
    expect(trimmedOverlaps(f.model)).toEqual([]);
  });
  it('revize 12-24 RV-89: přidání vikýře nepřehodí zamčenou krajní krokev střešního okna', () => {
    const f = fixture();
    const roofId = gable(f);
    f.run('roofFrame.create', { roofId, collars: false });
    f.run('roofWindow.place', { roofId, edge: 0, template: 'stresni-kyvne-78x118', sill: 5500, s: 3000 });
    const side = beams(f, 'rafter').find((b) => /:x0\..*a$/.test(b.generator?.key ?? ''))!;
    f.run('beam.update', { beamIds: [side.id], typeId: beams(f, 'wallplate')[0]!.typeId });
    f.run('dormer.create', {
      roofId,
      edge: 0,
      along: 8000,
      front: 'roof',
      eaveDistance: 800,
      width: 2000,
      window: false,
    });
    expect(trimmedOverlaps(f.model)).toEqual([]);
  });
});

describe('RV-97', () => {
  // Řez plnou vazbou má jít přes celou střechu s přesahem.

  it('revize 12-24 RV-97: čára řezu příčné vazby přesahuje okap i u střechy s přesahem 2,5 m', () => {
    const f = fixture();
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 8000 } },
      shape: 'gable',
      slope: 30,
      overhang: 2500,
      refOffset: 4000,
    });
    f.run('roofFrame.create', { roofId });
    const roof = f.model.elements[roofId!] as Roof;
    const ys = roofGeometry(f.model, roof).planes.flatMap((p) => p.polygon.map((q) => q.y));
    const c = trussCut(f.model, roof)!;
    const [lo, hi] = [Math.min(c.start.y, c.end.y), Math.max(c.start.y, c.end.y)];
    void ({} as Beam);
    expect({
      lo: lo < Math.min(...ys),
      hi: hi > Math.max(...ys),
      cara: [lo, hi],
      strecha: [Math.min(...ys), Math.max(...ys)],
    }).toMatchObject({ lo: true, hi: true });
  });
  it('revize 12-24 RV-97: řez „Příčná vazba“ z roofFrame.drawings ukáže celou střechu až k okapům', () => {
    const f = fixture();
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 8000 } },
      shape: 'gable',
      slope: 30,
      overhang: 2500,
      refOffset: 4000,
    });
    f.run('roofFrame.create', { roofId });
    const made = f.run('roofFrame.drawings', { roofId });
    const s = f.model.sections[made[1]!]!;
    const u = roofCut(
      f.model,
      f.model.elements[roofId!] as Roof,
      effectiveFrame(f.model.sectionPresets, s),
      s.range,
    ).flatMap((p) => p.shapes.flatMap((x) => x.outer.map((q) => q.x)));
    // Střecha s přesahy je široká 8000 + 2 × 2500 = 13 000 mm.
    expect(Math.round(Math.max(...u) - Math.min(...u))).toBeGreaterThanOrEqual(13000);
  });
});

describe('RV-101', () => {
  // Výchozí krokve podle tloušťky nosné vrstvy: nesmí to být ocelový profil.

  it('revize 12-24 RV-101: krov nevezme za krokve úzký ocelový U profil stejné výšky', () => {
    const f = fixture();
    const steel = Object.values(f.model.beamTypes).find((t) => t.profile.kind !== 'rect')?.materialId;
    const [u] = f.run('beamType.create', {
      name: 'U 200',
      width: 75,
      height: 200,
      profile: { kind: 'u', tw: 8.5, tf: 11.5 },
      ...(steel ? { materialId: steel } : { template: 'upn-120' }),
    });
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 8000 } },
      shape: 'gable',
      slope: 45,
      overhang: 500,
      refOffset: 4000,
    });
    f.run('roofFrame.create', { roofId });
    const r = Object.values(f.model.elements).find(
      (e): e is Beam => e.category === 'beam' && e.role === 'rafter',
    )!;
    expect(u).toBeDefined();
    expect([f.model.beamTypes[r.typeId]!.name, f.model.beamTypes[r.typeId]!.profile.kind]).toEqual([
      expect.stringContaining('100/200'),
      'rect',
    ]);
  });
});
