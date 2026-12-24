// Sloučení dílů se zaobleným spojem (docs/STAV-tvary-3d.md J): díl s `join` splyne s cílovým v jedno uzavřené těleso;
// kresba, chyby s cestou a náhradní chování bez knihovny.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { FULL_DEPTH, meshProblem, meshSilhouette, meshVolume, rayDepth, setSolidKernel, visibleEdges, edges3d, type MeshView, type TriMesh } from '../mesh/index.ts'; // prettier-ignore
import { solidKernel } from '../mesh/kernel.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import type { CustomTemplateDef, PartDef } from './custom-types.ts';
import { renameKey, usesOfKey } from './edit/map-formulas.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';
import { NO_JOIN } from './join-parts.ts';
import { templatePlan } from './plan.ts';

const J = 'STAV-tvary-3d J';
beforeAll(loadTestKernel);
const own = { k: null as ReturnType<typeof solidKernel> };
afterEach(() => {
  if (own.k) setSolidKernel(own.k);
});

type Box = readonly [number, number, number, number, number, number];
const box = (id: string, [x, y, z, dx, dy, dz]: Box, more: Partial<PartDef> = {}): PartDef => ({
  ...{ id, name: id, role: 'latka', shape: { kind: 'box' }, x, y, z, dx, dy, dz },
  ...more,
});
const def = (...parts: PartDef[]): CustomTemplateDef => ({
  ...{ name: 'Zkouška', markPrefix: 'Z', params: [] },
  roles: [
    { key: 'latka', label: 'Látka' },
    { key: 'drevo', label: 'Dřevo' },
  ],
  parts,
});
const SEAT: Box = [0, 0, 0, 400, 300, 50];
const WALL: Box = [0, 100, 40, 400, 50, 200];
const seat = (more?: Partial<PartDef>) => box('sedak', SEAT, more);
const back = (radius: number | string, more?: Partial<PartDef>) =>
  box('operak', WALL, { role: 'drevo', join: { to: 'sedak', radius }, ...more });
function ok(d: CustomTemplateDef, input = {}) {
  const e = evaluateTemplate(d, input);
  expect(e.issues).toEqual([]);
  return e;
}
const issue = (d: CustomTemplateDef) => evaluateTemplate(d).issues[0];
const FRONT: MeshView = { flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => -p.y };
const lines = (m: TriMesh, v: MeshView) =>
  visibleEdges(m, v, rayDepth(m, v), FULL_DEPTH, meshSilhouette(m, v));

describe(J, () => {
  it(`${J} 1: díl s join splyne s cílovým v jedno uzavřené těleso s jeho rolí`, () => {
    const { solids, envelope } = ok(def(seat(), back(30)));
    expect(solids.map((s) => [s.part, s.role])).toEqual([['sedak', 'latka']]);
    expect(meshProblem(solids[0]!.mesh!)).toBeNull();
    expect(envelope).toEqual({ w: 400, d: 300, h: 240 });
    expect('fillet' in solids[0]!).toBe(false);
  });

  it(`${J} 1: řetěz dílů skončí v jednom tělese, ostatní díly se nezmění`, () => {
    const knob = box('hlava', [150, 110, 220, 100, 30, 80], { join: { to: 'operak', radius: 8 } });
    const leg = box('noha', [10, 10, -100, 30, 30, 100], { role: 'drevo' });
    const { solids } = ok(def(leg, seat(), back(30), knob));
    expect(solids.map((s) => s.part)).toEqual(['noha', 'sedak']);
    expect(solids[0]).toEqual(ok(def(leg)).solids[0]);
    expect(solids[1]!.z + solids[1]!.dz).toBeCloseTo(300, 6);
  });

  it(`${J} 3: zaoblený spoj nemá čáru ve 3D ani v půdorysu, ostrý ji má`, () => {
    const mesh = (r: number) => ok(def(seat(), back(r))).solids[0]!.mesh!;
    // Vodorovné čáry ve výšce spoje po celé délce.
    const seam = (r: number) => {
      const l = edges3d(mesh(r), [], []).lines;
      return Array.from({ length: l.length / 6 }, (_, i) => l.slice(6 * i, 6 * i + 6)).filter(
        ([x, y, z, x2, , z2]) =>
          Math.abs(x! - x2!) > 50 && z! > 45 && z2! < 85 && y! > 60 && y! < 190 && z! === z2!,
      ).length;
    };
    expect(seam(30)).toBe(0);
    expect(seam(0)).toBeGreaterThan(0);
    // V půdorysu zůstanou jen hrany horní plochy opěráku.
    const plan = templatePlan(ok(def(seat(), back(30))).solids, 'free', false).medium;
    const ys = plan.flatMap((l) => ('points' in l ? l.points : []).map((p) => Math.round(p.y)));
    expect(ys.filter((y) => y > 60 && y < 99)).toEqual([]);
    expect(ys.filter((y) => y > 151 && y < 190)).toEqual([]);
  });

  it(`${J} 5: zrcadlené a opakované díly se spojí se sousední kopií`, () => {
    const post = box('sloupek', [20, 20, 40, 40, 40, 160], {
      join: { to: 'deska', radius: 10 },
      mirror: 'x',
    });
    const plate = box('deska', [0, 0, 0, 150, 100, 50], { mirror: 'x' });
    const far = box('zem', [0, 0, -20, 600, 100, 5]);
    const { solids } = ok(def(far, plate, post));
    expect(solids.map((s) => [s.part, Math.round(s.x)])).toEqual([
      ['zem', 0],
      ['deska', 0],
      ['deska', 450],
    ]);
    const [a, b] = [meshVolume(solids[1]!.mesh!), meshVolume(solids[2]!.mesh!)];
    expect(a).toBeCloseTo(b, 0);
    expect(a).toBeGreaterThan(150 * 100 * 50 + 40 * 40 * 150);
  });

  it(`${J} 5: spoj dvou připojených dílů má menší z jejich poloměrů`, () => {
    const side = box('bok', [180, 0, 40, 50, 300, 200], { join: { to: 'sedak', radius: 12 } });
    const m = ok(def(seat(), back(30), side)).solids[0]!.mesh!;
    // Svislý spoj opěráku s bokem ve výšce 150: oblouk o poloměru 12 kolem (168, 88).
    const near = m.points.filter((p) => p.z > 90 && p.x > 168.5 && p.x < 179.5 && p.y > 88.5 && p.y < 99.5);
    expect(near.length).toBeGreaterThan(3);
    for (const p of near) expect(Math.abs(Math.hypot(p.x - 168, p.y - 88) - 12)).toBeLessThan(0.3);
  });

  it(`${J} 6: oblý díl před opěrákem má v pohledu čáry i uvnitř obrysu, zakryté se nekreslí`, () => {
    const roll = box('valec', [100, 200, 40, 80, 80, 150], {
      shape: { kind: 'cylinder', axis: 'z', sides: 48 },
      join: { to: 'sedak', radius: 15 },
    });
    const m = ok(def(seat(), back(20), roll)).solids[0]!.mesh!;
    const upright = (v: MeshView) =>
      lines(m, v).filter((l) => {
        const [a, b] = [l[0]!, l.at(-1)!];
        return Math.abs(a.x - b.x) < 12 && Math.abs(a.y - b.y) > 60;
      });
    const xs = upright(FRONT).map((l) => Math.round(l.at(l.length >> 1)!.x)).sort((a, b) => a - b); // prettier-ignore
    expect(xs).toEqual([100, 180]);
    const BACK: MeshView = { flat: (p) => ({ x: -p.x, y: p.z }), depth: (p) => p.y };
    expect(upright(BACK)).toEqual([]);
  });

  it(`${J} 7: chyby s cestou – neznámý díl, kruh, role a tvar, který sloučit nejde`, () => {
    const at = (d: CustomTemplateDef) => [issue(d)?.path, issue(d)?.message];
    expect(at(def(seat(), back(10, { join: { to: 'sedk', radius: 5 } })))).toEqual([
      'parts[1].join.to',
      expect.stringContaining('myslel jste „sedak“'),
    ]);
    expect(at(def(seat({ join: { to: 'operak', radius: 5 } }), back(10)))).toEqual([
      'parts[0].join.to',
      expect.stringContaining('do kruhu'),
    ]);
    expect(at(def(seat(), back(10, { role: 'odečíst' })))[1]).toContain('sloučit nejde');
    expect(at(def(seat(), { ...back(10), join: { to: 'sedak' } as never }))).toEqual([
      'parts[1].join.radius',
      'chybí poloměr spoje (0 = ostrý spoj)',
    ]);
    expect(at(def(seat(), back('-5')))[0]).toBe('parts[1].join.radius');
  });

  it(`${J} 7: díly, které se nedotýkají, a poloměr, který se nevejde, řeknou co s tím`, () => {
    const away = issue(def(seat(), back(10, { z: 80 })));
    expect(away?.path).toBe('parts[1].join');
    expect(away?.message).toContain('nedotýká – posuň ho');
    const u: PartDef = {
      ...box('u', [100, 60, 40, 200, 180, 200]),
      shape: {
        kind: 'extrusion',
        axis: 'z',
        fit: 'exact',
        contour: { points: [[0, 0], [200, 0], [200, 180], [150, 180], [150, 50], [50, 50], [50, 180], [0, 180]] }, // prettier-ignore
      },
      join: { to: 'sedak', radius: 70 },
    };
    const wide = issue(def(seat(), u));
    expect(wide?.path).toBe('parts[1].join.radius');
    const most = Number(/nejvýš asi (\d+) mm/.exec(wide?.message ?? '')?.[1]);
    expect(most).toBeGreaterThan(40);
    expect(most).toBeLessThanOrEqual(50);
    ok(def(seat(), { ...u, join: { to: 'sedak', radius: most } }));
  });

  it(`${J} 7: bez knihovny zůstanou díly zvlášť a šablona to oznámí`, () => {
    own.k = solidKernel();
    setSolidKernel(null);
    const e = ok(def(seat(), back(30)));
    expect(e.solids.map((s) => s.part)).toEqual(['sedak', 'operak']);
    expect(e.notes).toContain(NO_JOIN);
  });

  it(`${J} 1: poloměr je vzorec – přejmenování míry ho najde a flex projde rozsahy`, () => {
    const d: CustomTemplateDef = {
      ...def(seat(), back('zaoblení / 2')),
      params: [{ key: 'zaoblení', label: 'Zaoblení', unit: 'mm', default: 40, min: 0, max: 80 }],
    };
    expect(usesOfKey(d, 'zaoblení').partIds).toEqual(['operak']);
    expect(renameKey(d, 'zaoblení', 'r').parts[1]!.join).toEqual({ to: 'sedak', radius: 'r / 2' });
    expect(flexTemplate(d).ok).toBe(true);
  });

  it(`${J} 1: otvor se odečte ze sloučeného tělesa i pod jménem připojeného dílu`, () => {
    const hole = box('otvor', [190, 50, 120, 20, 150, 20], { role: 'odečíst', from: ['operak'] });
    const [cut] = ok(def(seat(), back(30), hole)).solids;
    const [full] = ok(def(seat(), back(30))).solids;
    expect(meshVolume(full!.mesh!) - meshVolume(cut!.mesh!)).toBeCloseTo(20 * 20 * 50, 0);
  });

  it(`${J} 7: skrytý cílový díl nechá připojený zvlášť a řekne to`, () => {
    const e = ok(def(box('deska', [0, 0, 300, 100, 100, 20]), seat({ when: 0 }), back(30)));
    expect(e.solids.map((s) => s.part)).toEqual(['deska', 'operak']);
    expect(e.notes?.[0]).toContain('zůstává zvlášť');
  });
});
