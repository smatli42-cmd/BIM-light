// Čelní prkno „okap i štít“ u vikýře (nález ze skutečného projektu 1. 1. 2027): hrana napojená na hlavní střechu
// není volná a boční prkno končí tam, kde by se ponořilo pod krytinu hlavní střechy.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { DORMER_EAVE_SCENE } from '../samples/scenes-okap-vikyre.ts';
import { WIDE_DORMER_SCENE } from '../samples/scenes-vikyr-siroky.ts';
import { roofSolids } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';
import { roofEdgeSolids } from './profiles.ts';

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
});
