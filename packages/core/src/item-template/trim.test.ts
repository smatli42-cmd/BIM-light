// Lem a šev po povrchu (docs/STAV-tvary-3d.md L): čára vedená body, hranou nebo rovinou, šňůra lemu, kresba podle
// podrobnosti, zrcadlení a chyby s cestou.
import { beforeAll, describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { closestOn } from '../mesh/closest.ts';
import { edges3d, isClosedMesh, meshVolume, type TriMesh } from '../mesh/index.ts';
import { dist } from '../mesh/vec.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import type { CustomTemplateDef, PartDef } from './custom-types.ts';
import { renameKey } from './edit/map-formulas.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';
import type { PartSolid } from './parts.ts';
import { templatePlan } from './plan.ts';
import type { TrimShape } from './trim-types.ts';

const L = 'STAV-tvary-3d L';
beforeAll(loadTestKernel);

const box = (
  id: string,
  [x, y, z]: number[],
  [dx, dy, dz]: (number | string)[],
  more: Partial<PartDef> = {},
) =>
  ({ ...{ id, name: id, role: 'latka', shape: { kind: 'box' }, x, y, z, dx, dy, dz }, ...more }) as PartDef;
const trim = (shape: Omit<TrimShape, 'kind'>, more: Partial<PartDef> = {}): PartDef => ({
  ...{ id: 'lem', name: 'Lem', role: 'kedr', x: 0, y: 0, z: 0 },
  ...{ shape: { kind: 'trim', ...shape } },
  ...more,
});
const def = (...parts: PartDef[]): CustomTemplateDef => ({
  ...{ name: 'Zkouška', markPrefix: 'Z', params: [], parts },
  roles: [
    { key: 'latka', label: 'Látka' },
    { key: 'kedr', label: 'Kedr' },
  ],
});
const SEAT = box('sedak', [0, 0, 0], [600, 500, 150]);
/** Válec ležící podél x, poloměr 100. */
const ROLL = box('valec', [0, 0, 0], [400, 200, 200], { shape: { kind: 'cylinder', axis: 'x', sides: 64 } });
const p3 = (...pts: [number, number, number][]) => pts.map(([x, y, z]) => ({ x, y, z }));

function ok(d: CustomTemplateDef) {
  const e = evaluateTemplate(d);
  expect(e.issues).toEqual([]);
  return e;
}
const of = (solids: readonly PartSolid[], part: string) => solids.filter((s) => s.part === part);
const seamsOf = (solids: readonly PartSolid[], part: string) =>
  of(solids, part).flatMap((s) => s.mesh?.seams ?? []);
const long = (l: readonly Vec3[]) => l.slice(1).reduce((s, p, i) => s + dist(p, l[i] as Vec3), 0);
const first = (d: CustomTemplateDef) => {
  const i = evaluateTemplate(d).issues[0];
  return `${i?.path}: ${i?.message}`;
};
/** Největší odchylka čáry od povrchu (zkouší se i mezi body). */
const off = (line: readonly Vec3[], m: TriMesh) => {
  const on = closestOn(m);
  return Math.max(
    ...line.slice(1).flatMap((q, i) => {
      const p = line[i] as Vec3;
      return [0, 0.25, 0.5, 0.75].map((t) => {
        const at = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t };
        return on(at)?.d ?? Infinity;
      });
    }),
  );
};

describe(`${L} 1–3: vedení čáry`, () => {
  it(`${L} 1: rovina dá obvod řezu, body jeho část nebo nejbližší smyčku`, () => {
    const all = seamsOf(ok(def(SEAT, trim({ on: 'sedak', plane: { axis: 'z', at: 100 } }))).solids, 'sedak');
    expect(all).toHaveLength(1);
    expect(long(all[0] as Vec3[])).toBeCloseTo(2 * (600 + 500), 3);
    const front = { on: 'sedak', plane: { axis: 'z', at: 100 } as const };
    const part = (path: [number, number, number][]) =>
      long(seamsOf(ok(def(SEAT, trim({ ...front, path: p3(...path) }))).solids, 'sedak')[0] as Vec3[]);
    expect(part([[0, 400, 100], [600, 400, 100]])).toBeCloseTo(800, 3); // prettier-ignore
    expect(part([[0, 400, 100], [300, 0, 100], [600, 400, 100]])).toBeCloseTo(1400, 3); // prettier-ignore
  });

  it(`${L} 1: hrana dílu mezi body a celá hrana jedním bodem`, () => {
    const rim = { on: 'sedak', follow: 'edge' as const };
    const top = ok(def(SEAT, trim({ ...rim, path: p3([0, 0, 150], [600, 0, 150], [600, 500, 150], [0, 500, 150]), closed: true }))); // prettier-ignore
    expect(long(seamsOf(top.solids, 'sedak')[0] as Vec3[])).toBeCloseTo(2200, 3);
    const some = ok(def(SEAT, trim({ ...rim, path: p3([200, 505, 150], [600, 300, 155]) })));
    expect(long(seamsOf(some.solids, 'sedak')[0] as Vec3[])).toBeCloseTo(600, 3);
    const roll = ok(def(ROLL, trim({ on: 'valec', follow: 'edge', path: p3([400, 100, 200]) })));
    expect(Math.abs(long(seamsOf(roll.solids, 'valec')[0] as Vec3[]) - 2 * Math.PI * 100)).toBeLessThan(2);
  });

  it(`${L} 1, 5: body se přitáhnou k povrchu a čára po něm vede i přes hranu a po oblém tělese`, () => {
    const over = ok(def(SEAT, trim({ on: 'sedak', path: p3([300, 250, 160], [300, 510, 50]) })));
    const line = seamsOf(over.solids, 'sedak')[0] as Vec3[];
    expect(line[0]).toMatchObject({ x: 300, y: 250, z: 150 });
    expect(line.at(-1)).toMatchObject({ y: 500, z: 50 });
    expect(long(line)).toBeCloseTo(350, 0);
    expect(off(line, of(over.solids, 'sedak')[0]?.mesh as TriMesh)).toBeLessThan(0.5);
    const round = { on: 'valec', curve: true, path: p3([50, 0, 100], [200, 100, 200], [350, 200, 100]) };
    const roll = ok(def(ROLL, trim(round)));
    const curve = seamsOf(roll.solids, 'valec')[0] as Vec3[];
    expect(curve.length).toBeGreaterThan(10);
    expect(off(curve, of(roll.solids, 'valec')[0]?.mesh as TriMesh)).toBeLessThan(0.5);
  });

  it(`${L} 2: kedr je uzavřená šňůra napůl v povrchu s vlastní rolí; rozměry předmětu nezvětší`, () => {
    const e = ok(def(SEAT, trim({ on: 'sedak', plane: { axis: 'z', at: 100 }, d: 8 })));
    const [cord] = of(e.solids, 'lem');
    expect(cord).toMatchObject({ role: 'kedr' });
    expect(isClosedMesh(cord?.mesh as TriMesh)).toBe(true);
    // Osmiboký průřez šňůry má 0,9 plochy kruhu.
    const want = 0.9 * Math.PI * 16 * 2200;
    expect(Math.abs(meshVolume(cord?.mesh as TriMesh) / want - 1)).toBeLessThan(0.03);
    expect(cord?.x).toBeCloseTo(-4, 0);
    expect(e.envelope).toEqual({ w: 600, d: 500, h: 150 });
    const none = ok(def(SEAT, trim({ on: 'sedak', plane: { axis: 'z', at: 100 }, d: 0 })));
    expect(none.solids).toHaveLength(1);
  });

  it(`${L} 3: šev těleso nemá, je jen čarou povrchu ve 3D`, () => {
    const e = ok(def(SEAT, trim({ on: 'sedak', plane: { axis: 'z', at: 100 } })));
    expect(e.solids).toHaveLength(1);
    const mesh = e.solids[0]?.mesh as TriMesh;
    const plain = edges3d({ ...mesh, seams: [] }, [], []).lines.length;
    expect(edges3d(mesh, [], []).lines.length).toBe(plain + 4 * 6);
    expect(meshVolume(mesh)).toBeCloseTo(600 * 500 * 150, 0);
  });
});

describe(`${L} 4–7: kresba, sloučení a chyby`, () => {
  const plan = (d: CustomTemplateDef) => templatePlan(ok(d).solids, 'free', false);

  it(`${L} 4: půdorys – hrubá nic, střední jedna čára, jemná obrys šňůry; šev čára`, () => {
    const across = { on: 'sedak', path: p3([100, 100, 150], [500, 100, 150]) };
    const bare = plan(def(SEAT));
    const seam = plan(def(SEAT, trim(across)));
    const cord = plan(def(SEAT, trim({ ...across, d: 8 })));
    expect(seam.coarse).toHaveLength(bare.coarse.length);
    expect(cord.coarse).toEqual(seam.coarse);
    expect(seam.medium).toHaveLength(bare.medium.length + 1);
    expect(seam.fine).toHaveLength(bare.fine.length + 1);
    expect(cord.medium).toHaveLength(bare.medium.length + 1);
    expect(cord.medium.at(-1)).toMatchObject({ closed: false, role: 'inner' });
    expect(cord.fine.at(-1)).toMatchObject({ closed: true, role: 'inner' });
  });

  it(`${L} 5: čára pod jiným dílem se v půdorysu nekreslí ani čárkovaně`, () => {
    const lid = box('deka', [200, 50, 150], [200, 100, 30]);
    const d = (o: object) =>
      def(SEAT, lid, trim({ on: 'sedak', path: p3([100, 100, 150], [500, 100, 150]), ...o }));
    const lines = (o: object, k: 'medium' | 'fine') => plan(d(o))[k].length - plan(def(SEAT, lid))[k].length;
    expect([lines({}, 'medium'), lines({}, 'fine'), lines({ d: 8 }, 'medium')]).toEqual([2, 2, 2]);
    expect(plan(d({ d: 8 })).fine.filter((l) => l.kind !== 'fill' && l.role === 'hidden')).toEqual([]);
  });

  it(`${L} 5: vede i po tělese sloučeném z dílů a po odečtení`, () => {
    const back = box('operak', [0, 0, 100], [600, 100, 400], { join: { to: 'sedak', radius: 40 } });
    const line = trim({ on: 'operak', path: p3([300, 100, 400], [300, 400, 150]) });
    const hole = box('dira', [250, 60, 420], [100, 100, 40], { role: 'odečíst' });
    const e = ok(def(SEAT, back, line, hole));
    const seam = seamsOf(e.solids, 'sedak')[0] as Vec3[];
    expect(off(seam, of(e.solids, 'sedak')[0]?.mesh as TriMesh)).toBeLessThan(0.5);
    // Přes kout R 40 je cesta kratší než přes ostrý roh (250 + 300).
    expect(long(seam)).toBeLessThan(535);
    expect(long(seam)).toBeGreaterThan(520);
  });

  it(`${L} 6: změna míry čáru posune, zrcadlená kopie leží na druhé straně`, () => {
    const d: CustomTemplateDef = {
      ...def(
        box('sedak', [0, 0, 0], ['šířka', 500, 150]),
        trim({ on: 'sedak', path: [{ x: 50, y: 0, z: 150 }, { x: 50, y: 'hl', z: 150 }], d: 6 }, { mirror: 'x' }), // prettier-ignore
      ),
      params: [
        { key: 'šířka', label: 'Šířka', unit: 'mm', default: 600, min: 400, max: 900 },
        { key: 'hl', label: 'Délka švu', unit: 'mm', default: 500, min: 300, max: 500 },
      ],
    };
    const at = (šířka: number) =>
      of(evaluateTemplate(d, { šířka }).solids, 'lem').map((s) => Math.round(s.x + 3));
    expect(at(600)).toEqual([50, 550]);
    expect(at(800)).toEqual([50, 750]);
    expect(flexTemplate(d)).toMatchObject({ ok: true, failed: [] });
    const renamed = renameKey(d, 'hl', 'délka').parts[1]?.shape as TrimShape;
    expect(renamed).toMatchObject({ on: 'sedak', path: [{ y: 0 }, { y: 'délka' }] });
    const plane = renameKey(def(SEAT, trim({ on: 'sedak', plane: { axis: 'x', at: 'a/2' } })), 'a', 'b');
    expect(plane.parts[1]?.shape).toMatchObject({ plane: { axis: 'x', at: 'b/2' } });
    const both = ok(def(SEAT, trim({ on: 'sedak', plane: { axis: 'x', at: 50 } }, { mirror: 'x' })));
    expect(seamsOf(both.solids, 'sedak').map((l) => Math.round((l[0] as Vec3).x))).toEqual([50, 550]);
  });

  it(`${L} 7: chyby s cestou`, () => {
    const t = (shape: object) => first(def(SEAT, trim(shape as TrimShape)));
    const line = p3([100, 100, 150], [500, 100, 150]);
    expect(t({ on: 'sedk', path: line })).toMatch(/^parts\[1\]\.shape\.on: .*myslel/);
    expect(t({ on: 'sedak', path: p3([100, 100, 150], [500, 100, 260]) })).toMatch(
      /shape\.path\[1\]: .*110 mm od povrchu.*nejvýš 30/,
    );
    expect(t({ on: 'sedak', plane: { axis: 'z', at: 400 } })).toMatch(
      /shape\.plane\.at: .*z = 400.*od 0 do 150/,
    );
    expect(t({ on: 'sedak', follow: 'edge', path: p3([300, 250, 150]) })).toMatch(
      /path\[0\]: .*mm od nejbližší hrany/,
    );
    expect(t({ on: 'sedak', follow: 'edge', path: p3([0, 250, 150]) })).toMatch(/path\[0\]: .*větví/);
    expect(t({ on: 'sedak' })).toMatch(/shape\.path: .*plane/);
    expect(t({ on: 'sedak', path: line, d: 90 })).toMatch(/shape\.d: /);
    expect(t({ on: 'sedak', path: line, follow: 'edge', plane: { axis: 'z', at: 1 } })).toMatch(
      /shape\.plane: /,
    );
    const ball = box('koule', [0, 0, 0], [], { shape: { kind: 'sweep', path: p3([0, 0, 50], [0, 300, 50]), sections: [{ contour: { ellipse: [80, 80] } }], startFillet: 20, endFillet: 20 } }); // prettier-ignore
    expect(first(def(ball, trim({ on: 'koule', follow: 'edge', path: p3([0, 100, 90]) })))).toMatch(
      /shape\.follow: .*edge: true/,
    );
    expect(first(def(SEAT, trim({ on: 'sedak', path: line }, { join: { to: 'sedak', radius: 0 } })))).toMatch(
      /join: .*lem/,
    );
  });
});
