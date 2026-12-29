// Šikmé, kuželové nohy a nohy z AI u stolu (menu nábytku E7 bod 4): souměrnost, změna rozměrů, luby, výpis, zrcadlo.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Vec3 } from '../covering/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cabinetClashes } from './clash.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { cabinetFittings } from './handles.ts';
import { mirroredCabinet } from './mirror.ts';
import { rebuildTable } from './table-build.ts';
import { profilePartRows } from './profile-part-rows.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'maketa-menu-nabytku 5 / E7';

function table(more: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0), width: 1600, depth: 800, height: 750 };
  const [id] = f.run('cabinet.createTable', { ...at, base: 'legs', ...more });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const part = (gen: string) => c().profileParts!.find((p) => p.gen === `table:${gen}`)!;
  const set = (gen: string, p: object) =>
    f.run('cabinet.setTableLeg', { cabinetId: id, partId: part(gen).id, ...p });
  const resize = (p: object) => f.run('cabinet.setTable', { cabinetId: id, ...p });
  const pts = (gen: string): Vec3[] =>
    cabinetSolids(f.model, c())
      .filter((s) => s.boardId === `prof:${part(gen).id}:0`)
      .flatMap((s) => s.faces.flat());
  return { f, id: id as string, c, part, set, resize, pts };
}
const LEGS = ['leg:fl', 'leg:fr', 'leg:bl', 'leg:br'];
const extent = (ps: readonly Vec2[], k: 'x' | 'y') => {
  const v = ps.map((p) => p[k]);
  return [Math.min(...v), Math.max(...v)] as const;
};

/** Čtyři nohy jsou zrcadla jedné: pata i vršek stejně daleko od středu stolu, šikmo i kuželovitě. */
function symmetric(t: ReturnType<typeof table>, w: number, d: number) {
  const seen = LEGS.map((g) => {
    const [a, b] = t.part(g).path as [Vec3, Vec3];
    return [a, b]
      .flatMap((q) => [Math.abs(q.x - w / 2), Math.abs(q.y - d / 2)])
      .map((v) => Math.round(v * 100));
  });
  for (const s of seen) expect(s).toEqual(seen[0]);
}

describe(`${P} 4: šikmé a kuželové nohy`, () => {
  it(`${P} 4: čtyři šikmé kuželové nohy souměrně; pata vodorovná a užší, vršek pod deskou; změna rozměru je nerozhodí`, () => {
    const t = table();
    const foot = t.part('leg:fl').path[0]!;
    t.set('leg:fl', { all: true, tilt: 10, tip: 20 });
    symmetric(t, 1600, 800);
    expect(t.part('leg:fl').path[0]).toEqual(foot);
    const [a, b] = t.part('leg:fl').path as [Vec3, Vec3];
    expect(b.x).toBeGreaterThan(a.x);
    expect((Math.atan(Math.hypot(b.x - a.x, b.y - a.y) / (b.z - a.z)) * 180) / Math.PI).toBeCloseTo(10, 6);
    const low = t.pts('leg:fl').filter((p) => Math.abs(p.z) < 0.01);
    const high = t.pts('leg:fl').filter((p) => Math.abs(p.z - b.z) < 0.01);
    expect(low.length).toBeGreaterThan(3);
    const wide = (ps: Vec3[]) => extent(ps, 'x')[1] - extent(ps, 'x')[0];
    expect(wide(low)).toBeCloseTo(20, 3);
    expect(wide(high)).toBeCloseTo(40, 3);
    t.resize({ width: 2200, depth: 1000, height: 720 });
    symmetric(t, 2200, 1000);
    expect(t.c().table).toMatchObject({ legTilt: 10, legTip: 20 });
    expect(cabinetClashes(t.f.model)).toEqual([]);
    for (const g of LEGS) {
      const [x0, x1] = extent(t.pts(g), 'x');
      const [y0, y1] = extent(t.pts(g), 'y');
      expect(x0 >= 0 && x1 <= 2200 && y0 >= 0 && y1 <= 1000).toBe(true);
    }
  });

  it(`${P} 4: luby dojdou k šikmým nohám bez mezery a nohy do nich nenaráží; sklon 0 vrátí svislé`, () => {
    const t = table({ base: 'frame' });
    const was = JSON.stringify(t.c().profileParts);
    t.set('leg:fl', { all: true, tilt: 8 });
    const rail = t.part('rail:front').path as [Vec3, Vec3];
    const leg = t.part('leg:fl').path as [Vec3, Vec3];
    expect(rail[0].y).toBeCloseTo(leg[1].y, 6);
    expect(rail[0].x).toBeLessThanOrEqual(leg[1].x + 20.01);
    expect(cabinetClashes(t.f.model)).toEqual([]);
    t.set('leg:fl', { all: true, tilt: 0 });
    expect(JSON.stringify(t.c().profileParts)).toBe(was);
  });

  it(`${P} 4: jedna noha jinak, výpis píše kužel, zrcadlo a půdorys drží, vrátit automatickou`, () => {
    const t = table();
    t.set('leg:fl', { tilt: 12, tip: 25 });
    expect(t.part('leg:fr').taper).toBeUndefined();
    const rows = profilePartRows(t.f.model, t.c(), 1);
    expect(rows.map((r) => r.count).sort()).toEqual([1, 3]);
    expect(rows.find((r) => r.count === 1)!.note).toMatch(/kužel na 25 mm/);
    const m = mirroredCabinet(t.c());
    expect(m.table!.bars).toMatchObject([{ key: 'leg:fr', tilt: 12, tip: 25 }]);
    expect(drawView(t.f.model, t.f.viewId).primitives.length).toBeGreaterThan(0);
    t.set('leg:fl', { auto: true });
    expect(t.c().table!.bars ?? []).toEqual([]);
  });

  it(`${P} 4: příliš velký sklon, sklon lubu a sklon nohy z AI se srozumitelně odmítnou`, () => {
    const t = table({ base: 'frame', width: 400, depth: 400, inset: 40 });
    expect(() => t.set('leg:fl', { all: true, tilt: 30 })).toThrow(/sklon/);
    const u = table({ base: 'frame' });
    expect(() => u.set('rail:front', { tilt: 5 })).toThrow(/Lub nemá/);
    u.set('leg:fl', { all: true, part: { template: 'turned-leg' } });
    expect(() => u.set('leg:fl', { tilt: 5 })).toThrow(/Noha z AI/);
  });
});

describe(`${P} 4: noha z AI u stolu`, () => {
  it(`${P} 4: všechny nohy z AI pod desku i po změně výšky, výpis počítá 4, luby zůstanou, zpět na profil`, () => {
    const t = table({ base: 'frame' });
    t.set('leg:fl', { all: true, part: { template: 'turned-leg', params: { horní: 60 } } });
    const legs = () => cabinetCustomParts(t.f.model, t.c());
    expect(legs().map((p) => p.id)).toEqual(LEGS.map((g) => `prof:${t.part(g).id}:0`));
    expect(legs()[0]!.box.dz).toBe(725);
    t.resize({ width: 2000, height: 900 });
    expect(legs()[0]!.box.dz).toBe(875);
    symmetric(t, 2000, 800);
    expect(cabinetFittings(t.c(), t.f.model).find((r) => r.kind === 'leg')).toMatchObject({ count: 4 });
    expect(cabinetClashes(t.f.model)).toEqual([]);
    t.set('leg:fl', { part: null });
    expect(legs()).toHaveLength(3);
    t.set('leg:fr', { all: true, part: null });
    expect([legs().length, t.c().table!.legTypeId]).toEqual([0, undefined]);
  });

  it(`${P} 4: vlásenková noha míří špičkou ven ve všech rozích; profil celé podnože vrátí profil`, () => {
    const t = table();
    t.set('leg:fl', { all: true, part: { template: 'hairpin-leg' } });
    for (const g of LEGS) {
      const low = t.pts(g).filter((p) => p.z < 20);
      const all = t.pts(g);
      const out = (k: 'x' | 'y', mid: number) => {
        const far = (ps: Vec3[]) => Math.max(...ps.map((p) => Math.abs(p[k] - mid)));
        return far(all) - far(low);
      };
      expect(out('x', 800)).toBeLessThan(15);
      expect(out('y', 400)).toBeLessThan(15);
    }
    t.resize({ template: 'rhs-60x30' });
    expect(cabinetCustomParts(t.f.model, t.c())).toEqual([]);
  });
});

describe('základ 4: zastaralé výsledky / zrcadlený stůl', () => {
  it('zrcadlená šikmá noha vede dál od podlahy k desce, i ta uprostřed kratší strany', () => {
    const t = table({ width: 1600, depth: 800 });
    t.f.run('cabinet.addTableLeg', { cabinetId: t.id, x: 75, y: 400 });
    t.set('leg:fl', { all: true, tilt: 10, tip: 15 });
    const mirrored = mirroredCabinet(t.c());
    const again = rebuildTable(t.f.model, mirrored, mirrored.table!);
    const paths = (c: Cabinet) =>
      Object.fromEntries(
        c.profileParts!.map((p) => [
          p.gen,
          p.path.map((q) => [q.x, q.y, q.z].map((v) => Math.round(v * 10))),
        ]),
      );
    expect(mirrored.profileParts!.length).toBe(5);
    expect(paths(mirrored)).toEqual(paths(again));
  });
});
