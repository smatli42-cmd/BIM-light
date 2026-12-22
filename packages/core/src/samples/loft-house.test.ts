// Dům s podkrovím nesmí mít kolize (zadání ukázky 2026-12-22, část 3): vestavěné kontroly programu, zařízení
// proti sobě, stěnám, schodišti, šikmině a otvorům, krov proti střešním oknům a příčky proti oknům. Volný průchod
// a texty výkresů hlídají loft-house-walk.test.ts a loft-house-texts.test.ts.
import { describe, expect, it } from 'vitest';
import { beamSolid } from '../beam/geometry.ts';
import { allBeams } from '../beam/queries.ts';
import { createCoreRegistry } from '../commands/all.ts';
import type { Vec3 } from '../covering/frame.ts';
import { roofWindowFrame } from '../roof-window/frame.ts';
import { roofWindowPlanFrame } from '../roof-window/plan.ts';
import { boxOfPts, boxesMeet, hull, solidPlan } from '../stair/clash-geom.ts';
import { stairGeometry } from '../stair/geometry.ts';
import { stairAllSolids } from '../stair/solids-all.ts';
import { buildingUnderside, zAt } from '../wall-roof/underside.ts';
import { LOFT, ROOF, slopeHeight, STOREY } from './loft-house-plan.ts';
import {
  clashDepth,
  depthOf,
  doorSwings,
  elevation,
  model,
  openingZones,
  pieces,
  railings,
  storeyNamed,
  wallPlans,
} from './loft-house-test-kit.ts';

const registry = createCoreRegistry();
const query = (name: string): unknown => registry.getQuery(name)?.run(model, {});
const [ground, attic] = [storeyNamed('1.NP'), storeyNamed(LOFT)];
const rect = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];
const roofWindows = Object.values(model.slabOpenings).filter((o) => o.roofPlace);

const slopes = buildingUnderside(model, attic);
/** Spodní líc podhledu nad bodem podkroví (mm nad ±0). */
const under = (x: number, y: number) =>
  Math.min(STOREY + ROOF.ceiling, ...slopes.map((f) => zAt(f, { x, y })));

describe('ukázka dum-podkrovi / kontroly programu', () => {
  it('model.check, model.integrity, cabinet.check a stair.check bez chyb i varování', () => {
    expect(query('model.check')).toEqual([]);
    expect(query('model.integrity')).toMatchObject({ ok: true, errors: 0, warnings: 0 });
    expect(query('cabinet.check')).toEqual([]);
    expect(query('stair.check')).toMatchObject([{ ok: true, findings: [] }]);
  });
});

describe('ukázka dum-podkrovi / zařízení', () => {
  it('kusy se neprotínají mezi sebou (vestavěný spotřebič, dřez a deska jen ve svém hostiteli)', () => {
    const own = (a: (typeof pieces)[number], b: (typeof pieces)[number]) =>
      a.hosts.includes(b.id) || b.hosts.includes(a.id);
    const bad = pieces.flatMap((a, i) =>
      pieces
        .slice(i + 1)
        .filter((b) => a.storeyId === b.storeyId && !own(a, b) && clashDepth(a, b) > 2)
        .map((b) => `${a.name} × ${b.name}`),
    );
    expect(pieces.length).toBeGreaterThan(50);
    expect(bad).toEqual([]);
  });

  it('kusy nezasahují do stěn', () => {
    const bad = pieces.flatMap((p) =>
      wallPlans
        .filter((w) => w.bottom < p.z1 - 2 && w.top > p.z0 + 2 && boxesMeet(w.box, p.box))
        .filter((w) => p.solids.some((s) => depthOf(w.outline, s.hull) > 2))
        .map((w) => `${p.name} × ${model.wallTypes[w.wall.typeId]?.name}`),
    );
    expect(bad).toEqual([]);
  });

  it('kusy nezasahují do schodiště ani do zábradlí', () => {
    const rails = [ground, attic].flatMap(railings);
    expect(rails.length).toBeGreaterThan(20);
    const steps = [
      ...Object.values(model.stairs).flatMap((s) => stairAllSolids(model, s).map(solidPlan)),
      ...rails,
    ];
    const bad = pieces.filter((p) =>
      p.solids.some((s) =>
        steps.some(
          (q) =>
            boxesMeet(q.box, s.box) &&
            Math.min(q.z1, s.z1) - Math.max(q.z0, s.z0) > 2 &&
            depthOf(q.hull, s.hull) > 2,
        ),
      ),
    );
    expect(bad.map((p) => p.name)).toEqual([]);
  });

  it('v podkroví se vejdou pod šikminu i pod strop', () => {
    // Výpočet šikminy v rozvrhu odpovídá střeše modelu.
    for (const y of [75, 800, 7000]) expect(under(5000, y)).toBeCloseTo(STOREY + slopeHeight(y), -1);
    const over = pieces
      .filter((p) => p.storeyId === attic)
      .filter((p) =>
        p.solids.some((s) => s.solid.faces.some((f) => f.some((q) => q.z > under(q.x, q.y) + 1))),
      );
    expect(over.map((p) => p.name)).toEqual([]);
  });

  it('nekryjí okna ani dveře', () => {
    const bad = [ground, attic].flatMap((storeyId) =>
      openingZones(storeyId, 300).flatMap((z) =>
        pieces
          .filter((p) => p.storeyId === storeyId && p.z1 > z.bottom + 2 && p.z0 < z.top - 2)
          .filter((p) => p.solids.some((s) => s.z1 > z.bottom + 2 && depthOf(z.rect, s.hull) > 2))
          .map((p) => `${p.name} × ${z.opening.id}`),
      ),
    );
    expect(bad).toEqual([]);
  });
});

describe('ukázka dum-podkrovi / dveře, okna, krov a schodiště', () => {
  it('plocha otevírání dveří je volná – bez nábytku, schodů i křídla jiných dveří', () => {
    const bad = (
      [
        ['Půdorys 1.NP', ground, 6],
        ['Půdorys podkroví', attic, 5],
      ] as const
    ).flatMap(([plan, storeyId, count]) => {
      const doors = doorSwings(plan);
      expect(doors).toHaveLength(count);
      const top = elevation(storeyId) + 2020;
      const stair = Object.values(model.stairs)
        .flatMap((s) => stairAllSolids(model, s).map(solidPlan))
        .filter((s) => storeyId === ground && s.z0 < top);
      const rails = railings(storeyId);
      const solids = pieces.filter((p) => p.storeyId === storeyId && p.z0 < top).flatMap((p) => p.solids);
      return doors.flatMap((d, i) => [
        ...[...solids, ...stair, ...rails]
          .filter((s) => depthOf(d.ring, s.hull) > 2)
          .map(() => `${plan}: ${d.id}`),
        ...doors.slice(i + 1).filter((e) => depthOf(d.ring, e.ring) > 2).map((e) => `${d.id} × ${e.id}`), // prettier-ignore
      ]);
    });
    expect(bad).toEqual([]);
  });

  it('příčky se nekříží s okny ani dveřmi, ani pod střešním oknem', () => {
    const bad = [ground, attic].flatMap((storeyId) => {
      const others = wallPlans.filter((w) => w.wall.storeyId === storeyId);
      const frames =
        storeyId === attic
          ? roofWindows.flatMap((o) => {
              const f = roofWindowPlanFrame(model, o);
              return f ? [f] : [];
            })
          : [];
      expect(frames).toHaveLength(storeyId === attic ? 7 : 0);
      // Předstěna pod okapem jde pod oknem (končí pod rámem), počítají se jen příčky napříč.
      const across = others.filter((w) => w.wall.path.start.x === w.wall.path.end.x);
      return [
        ...openingZones(storeyId, 100).flatMap((z) =>
          others.filter((w) => w.wall.id !== z.wall?.id && depthOf(w.outline, hull(z.rect)) > 2),
        ),
        ...frames.flatMap((f) => across.filter((w) => depthOf(w.outline, hull(f)) > 2)),
      ].map((w) => `${model.wallTypes[w.wall.typeId]?.name} ${JSON.stringify(w.wall.path)}`);
    });
    expect(roofWindows).toHaveLength(7);
    expect(bad).toEqual([]);
  });

  it('krokve, kleštiny ani výměny nejdou přes rám střešního okna', () => {
    // Okno stojí kolmo k rovině střechy, proto se porovnává v ní: s po okapu, t po spádnici, w kolmo ven.
    const beams = allBeams(model).map((b) => beamSolid(model, b).faces.flat());
    const bad = roofWindows.flatMap((o) => {
      const f = roofWindowFrame(model, o);
      const p = o.roofPlace;
      if (!f || !p) return [`${o.id} bez rámu`];
      const along = (q: Vec3, d: Vec3) =>
        (q.x - f.origin.x) * d.x + (q.y - f.origin.y) * d.y + (q.z - f.origin.z) * d.z;
      const [ds, dt] = [p.width / 2 - f.joint, p.height - f.joint];
      const frame = rect(p.s - ds, p.t + f.joint, p.s + ds, p.t + dt);
      return beams
        .filter((b) => {
          const w = b.map((q) => along(q, f.n));
          return Math.max(...w) > 2 && Math.min(...w) < f.wTop;
        })
        .filter((b) => depthOf(hull(b.map((q) => ({ x: along(q, f.u), y: along(q, f.v) }))), frame) > 2)
        .map(() => o.id);
    });
    expect(beams.length).toBeGreaterThan(40);
    expect(bad).toEqual([]);
  });

  it('krokve se nepřekrývají ani mezi sousedními střešními okny', () => {
    const rafters = allBeams(model)
      .filter((b) => b.role === 'rafter')
      .map((b) => hull(beamSolid(model, b).faces.flat()));
    const bad = rafters.flatMap((a, i) => rafters.slice(i + 1).filter((b) => depthOf(a, b) > 2));
    expect(rafters.length).toBeGreaterThan(20);
    expect(bad).toEqual([]);
  });

  it('schodiště: otvor ve stropě kryje celá ramena a nad výstupem je podchodná výška aspoň 2 100 mm', () => {
    const hole = Object.values(model.slabOpenings).find((o) => o.generator);
    const box = boxOfPts(hole?.outline ?? []);
    const steps = Object.values(model.stairs).flatMap((s) => stairAllSolids(model, s).map(solidPlan));
    const all = boxOfPts(steps.flatMap((s) => s.hull));
    expect(hole?.hostIds).toHaveLength(2);
    expect(all.min.x).toBeGreaterThanOrEqual(box.min.x - 1);
    expect(all.max.x).toBeLessThanOrEqual(box.max.x + 1);
    expect(all.min.y).toBeGreaterThanOrEqual(box.min.y - 1);
    expect(all.max.y).toBeLessThanOrEqual(box.max.y + 1);
    // Strop hlídá stair.check, šikminu ne: výška nad každým rohem stupně ke střeše modelu.
    const treads = Object.values(model.stairs).flatMap((s) => {
      const g = stairGeometry(model, s);
      return typeof g === 'string' || !g ? [] : g.layout.treads;
    });
    const low = treads.flatMap((t) =>
      t.outline.filter((q) => under(q.x, q.y) - t.z < 2100).map((q) => `${t.number}: ${q.x}, ${q.y}`),
    );
    expect(treads.length).toBeGreaterThan(14);
    expect(low).toEqual([]);
  });
});
