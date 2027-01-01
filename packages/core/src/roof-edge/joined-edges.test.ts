// Čelní prkno „okap i štít“ u vikýře (nález ze skutečného projektu 1. 1. 2027): hrana napojená na hlavní střechu
// není volná a boční prkno končí tam, kde by se ponořilo pod krytinu hlavní střechy.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { DORMER_EAVE_SCENE } from '../samples/scenes-okap-vikyre.ts';
import { WIDE_DORMER_SCENE } from '../samples/scenes-vikyr-siroky.ts';
import { roofSolids } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';
import { computeSchedule } from '../schedule/index.ts';
import { ROOF_LINES_SCHEDULE } from '../schedule/source-roofs.ts';
import { roofEdgeSolids } from './profiles.ts';
import { roofLineLengths } from './report.ts';

const P = 'navrh-vikyre / nález 2027-01-01 čelní prkno vikýře';

/** Výška horního líce krytiny roviny `plane` (prodloužené) v bodě. */
function tiles(f: ReturnType<typeof fixture>, main: Roof, plane: number) {
  const own = roofSolids(f.model, main).filter((s) => s.plane === plane);
  const last = Math.max(...own.map((s) => s.layer));
  const [a, ...rest] = own.find((s) => s.layer === last)!.top as [Vec3, ...Vec3[]];
  const b = rest.find((p) => Math.abs(p.z - a.z) > 100)!;
  const c = rest.find((p) => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) > 1e6)!;
  const [u, v] = [b, c].map((q) => ({ x: q.x - a.x, y: q.y - a.y, z: q.z - a.z })) as [Vec3, Vec3];
  const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
  return (p: Vec3) => a.z - (n.x * (p.x - a.x) + n.y * (p.y - a.y)) / n.z;
}

describe(P, () => {
  // Široký vikýř na hřeben valby nevychází.
  const cases = [
    [WIDE_DORMER_SCENE, 'slope'],
    [DORMER_EAVE_SCENE, 'slope'],
    [DORMER_EAVE_SCENE, 'ridge'],
  ] as const;
  for (const [scene, to] of cases)
    it(`${P}: ${scene.key}, střecha vikýře ${to} – jen čelo a boky nad krytinou hlavní střechy`, () => {
      const f = fixture();
      scene.build(f as never);
      for (const d of Object.values(f.model.dormers ?? {}))
        f.run('dormer.update', { dormerId: d.id, roofTo: to });
      const roofs = Object.values(f.model.elements).filter((e): e is Roof => e.category === 'roof');
      for (const typeId of new Set(roofs.map((r) => r.typeId)))
        f.run('roofType.setEdgeProfiles', { typeId, fascia: { edges: 'eave-gable' }, gutter: null });
      const dormers = roofs.filter((r) => r.joinRoof);
      expect(dormers.length).toBeGreaterThan(0);
      for (const r of dormers) {
        const roof = f.model.elements[r.id] as Roof;
        const j = roof.joinRoof!;
        const main = f.model.elements[j.roofId] as Roof;
        const top = tiles(f, main, j.under ?? j.plane);
        const boards = roofEdgeSolids(f.model, roof).filter((s) => s.profile === 'fascia');
        expect(boards.some((s) => s.edge === 'eave')).toBe(true);
        // Boky vlevo i vpravo zůstanou.
        expect(
          new Set(boards.filter((s) => s.edge === 'gable').map((s) => Math.round(s.bottom[0]!.x / 500))).size,
        ).toBe(2);
        const pts = boards.flatMap((s) => [...s.bottom, ...s.top]);
        expect(Math.min(...pts.map((p) => p.z - top(p)))).toBeGreaterThan(-1);
      }
    });

  for (const [scene, to] of cases)
    it(`${P}: ${scene.key}, střecha vikýře ${to} – závětrná lišta jen na bocích, po styk krytin`, () => {
      const f = fixture();
      scene.build(f as never);
      for (const d of Object.values(f.model.dormers ?? {}))
        f.run('dormer.update', { dormerId: d.id, roofTo: to });
      const dormers = Object.values(f.model.elements).filter(
        (e): e is Roof => e.category === 'roof' && !!e.joinRoof,
      );
      expect(dormers.length).toBeGreaterThan(0);
      for (const roof of dormers) {
        const lines = roofLineLengths(f.model, roof);
        expect(lines.map((l) => l.kind).sort()).toEqual(['eave', 'gable', 'gable']);
        // Krytina vikýře končí v lomu, kde se potká s krytinou hlavní střechy.
        const solids = roofSolids(f.model, roof);
        const last = Math.max(...solids.map((s) => s.layer));
        const top = solids.filter((s) => s.layer === last).flatMap((s) => s.top);
        const [lo, hi] = [
          top.reduce((p, q) => (q.y < p.y ? q : p)),
          top.reduce((p, q) => (q.y > p.y ? q : p)),
        ];
        const length = Math.hypot(hi.y - lo.y, hi.z - lo.z) / 1000;
        for (const l of lines.filter((x) => x.kind === 'gable')) expect(l.length).toBeCloseTo(length, 2);
      }
    });

  it(`${P}: boční prkna dutého okapu jsou ve výkazu jeden řádek se dvěma kusy, i rozepsaném po položkách`, () => {
    const f = fixture();
    DORMER_EAVE_SCENE.build(f as never);
    const def = { ...ROOF_LINES_SCHEDULE, itemize: true, groupBy: [] };
    const rows = computeSchedule(f.model, def).rows.map((r) => r.cells);
    const sides = rows.filter((c) => c['kind'] === 'štít' && String(c['element']).startsWith('Čelo okapu'));
    expect(sides).toHaveLength(1);
    expect(Number(sides[0]!['count'])).toBe(2);
    const roof = Object.values(f.model.elements).find(
      (e): e is Roof => e.category === 'roof' && !!e.hollowEave,
    )!;
    const boards = roofEdgeSolids(f.model, roof).filter((s) => s.edge === 'gable' && s.girth);
    expect(Number(sides[0]!['length'])).toBeCloseTo(boards.reduce((t, s) => t + s.length, 0) / 1000, 2);
  });
});
