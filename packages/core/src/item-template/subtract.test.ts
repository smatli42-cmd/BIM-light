// Odečtení dílu (docs/STAV-tvary-3d.md O): role „odečíst“ vyřízne tvar z ostatních dílů, výsledek jde řezat, promítat i
// kreslit ve 3D; bez knihovny zůstane díl celý a šablona to oznámí.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cutMesh, edges3d, isClosedMesh, meshVolume, setSolidKernel } from '../mesh/index.ts';
import { solidKernel } from '../mesh/kernel.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import type { CustomTemplateDef, LoftShape, PartDef } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { NO_KERNEL } from './subtract-parts.ts';
import { customShape } from './adapter.ts';
import { templatePlan } from './plan.ts';

const O = 'STAV-tvary-3d O';
beforeAll(loadTestKernel);
const own = { k: null as ReturnType<typeof solidKernel> };
afterEach(() => {
  if (own.k) setSolidKernel(own.k);
});

const box = (id: string, x: number, dx: number, more: Partial<PartDef> = {}): PartDef => ({
  ...{ id, name: id, role: 'body', shape: { kind: 'box' }, x, y: 0, z: 0, dx, dy: 200, dz: 100 },
  ...more,
});
/** Svislý válec ø 40 skrz. */
const hole = (more: Partial<PartDef> = {}): PartDef => ({
  ...{ id: 'otvor', name: 'Otvor', role: 'odečíst', shape: { kind: 'cylinder', axis: 'z', sides: 32 } },
  ...{ x: 80, y: 80, z: -10, dx: 40, dy: 40, dz: 200 },
  ...more,
});
const def = (...parts: PartDef[]): CustomTemplateDef => ({
  ...{ name: 'Zkouška', markPrefix: 'Z', params: [], roles: [{ key: 'body', label: 'Keramika' }] },
  parts,
});
function ok(d: CustomTemplateDef) {
  const e = evaluateTemplate(d);
  expect(e.issues).toEqual([]);
  return e;
}
const meshOf = (d: CustomTemplateDef, part: string) => ok(d).solids.find((s) => s.part === part)!.mesh!;
const area32 = 16 * 20 ** 2 * Math.sin((2 * Math.PI) / 32);

describe(O, () => {
  it(`${O} 1: válec odečtený z kvádru: uzavřené těleso, objem o válec menší, v řezu dva obrysy`, () => {
    const m = meshOf(def(box('a', 0, 200), hole()), 'a');
    expect(isClosedMesh(m)).toBe(true);
    expect(meshVolume(m)).toBeCloseTo(100 * (200 * 200 - area32), 0);
    const cut = cutMesh(m, { flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y }, 100);
    expect(cut).toHaveLength(2);
  });

  it(`${O} 2: bez from se odečte ze všech dílů, kterých se dotýká; s from jen z vyjmenovaných`, () => {
    const two = (from?: string[]) => def(box('a', 0, 100), box('b', 100, 100), hole(from && { from }));
    const cut = (from?: string[]) =>
      ok(two(from))
        .solids.filter((s) => s.mesh)
        .map((s) => s.part);
    expect(cut()).toEqual(['a', 'b']);
    expect(cut(['b'])).toEqual(['b']);
  });

  it(`${O} 3: opakování a zrcadlení odečítaného dílu udělá řadu otvorů`, () => {
    const row = hole({ x: 10, repeat: { count: 2, dx: 50 }, mirror: 'x' });
    const m = meshOf(def(box('a', 0, 400), row), 'a');
    expect(meshVolume(m)).toBeCloseTo(100 * (400 * 200 - 4 * area32), 0);
  });

  it(`${O} 4: hrany otvoru jsou ve 3D i v půdorysu, plášť válce hrany nemá`, () => {
    const d = def(box('a', 0, 200), hole());
    const m = meshOf(d, 'a');
    const lines = edges3d(m, [], []).lines;
    let len = 0;
    for (let i = 0; i < lines.length; i += 6)
      len += Math.hypot(...[0, 1, 2].map((k) => lines[i + 3 + k]! - lines[i + k]!));
    const ring = 32 * 2 * 20 * Math.sin(Math.PI / 32);
    expect(len).toBeCloseTo(8 * 200 + 4 * 100 + 2 * ring, 0);
    const plan = templatePlan(ok(d).solids, 'free', false).medium;
    expect(plan.some((l) => l.kind !== 'fill' && 'points' in l && l.points.length > 30)).toBe(true);
  });

  it(`${O} 5: vyznačené hrany přechodu zůstanou, vynucená zůstane vynucená a otvor je přeruší`, () => {
    const rect = { roundRect: [600, 400, 60] };
    const shape: LoftShape = {
      ...{ kind: 'loft', axis: 'z' },
      sections: [
        { at: 0, contour: rect },
        { at: 100, contour: rect, edge: 'always' },
        { at: 200, contour: rect },
      ],
    };
    const a = { ...box('a', 0, 0), shape, x: 300, y: 200 };
    const before = meshOf(def(a, hole({ x: 5000 })), 'a');
    const m = meshOf(def(a, hole({ x: -20, y: 180, z: 50, dz: 100 })), 'a');
    expect(before.always).toHaveLength(1);
    expect(m.always!.length).toBeGreaterThan(0);
    const len = (x: typeof m) =>
      x
        .always!.flatMap((k) =>
          x.edges[k]!.slice(1).map((q, i) => [x.points[q]!, x.points[x.edges[k]![i]!]!] as const),
        )
        .reduce((s, [p, q]) => s + Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z), 0);
    expect(len(before) - len(m)).toBeCloseTo(40, 0);
  });

  it(`${O} 6: bez knihovny zůstane díl celý, šablona to oznámí a po načtení se tvar spočítá znovu`, () => {
    own.k = solidKernel();
    const t = { ...def(box('a', 0, 200), hole()), id: 't' };
    setSolidKernel(null);
    const e = evaluateTemplate(t);
    expect(e.issues).toEqual([]);
    expect(e.notes).toEqual([NO_KERNEL]);
    expect(customShape(t, {}).boxes[0]!.mesh).toBeUndefined();
    expect(customShape(t, {}).cuts).toBeUndefined();
    setSolidKernel(own.k);
    expect(customShape(t, {}).boxes[0]!.mesh).toBeDefined();
  });

  it(`${O} 7: chyby a upozornění česky s cestou`, () => {
    const first = (d: CustomTemplateDef) => evaluateTemplate(d).issues[0];
    expect(first(def(box('a', 0, 200), hole({ from: ['b'] })))).toMatchObject({ path: 'parts[1].from[0]' });
    expect(first(def(box('a', 0, 200, { from: ['a'] })))?.path).toBe('parts[0].from');
    const all = first(
      def(box('a', 0, 200), hole({ shape: { kind: 'box' }, x: -10, y: -10, dx: 300, dy: 300 })),
    );
    expect(all).toMatchObject({ path: 'parts[0]' });
    expect(all!.message).toContain('nic nezbylo');
    const idle = evaluateTemplate(def(box('a', 0, 200), hole({ x: 900 })));
    expect(idle.issues).toEqual([]);
    expect(idle.notes![0]).toMatch(/otvor .*nedotýká/);
    expect(first({ ...def(box('a', 0, 200), hole()), mounts: ['front'], function: 'hardware' })?.path).toBe(
      'parts[1].role',
    );
  });
});
