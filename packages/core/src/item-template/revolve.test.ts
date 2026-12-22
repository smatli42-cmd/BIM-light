// Rotace profilu ve vlastní šabloně (docs/STAV-tvary-3d.md T2): umyvadla, část kruhu, profil knihovny, chyby.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { isClosedMesh, cutMesh, meshVolume, type MeshView } from '../mesh/index.ts';
import { ringPolygon } from '../profile/contour.ts';
import type { ProfileDef } from '../profile/types.ts';
import { itemTemplateEvaluate, itemTemplateLanguage } from '../queries/item-templates.ts';
import { OVAL_BASIN, ROUND_BASIN } from '../samples/item-template-round.ts';
import { signedArea } from '../slab/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { customItemTemplate } from './adapter.ts';
import { arcPoints } from './arc-points.ts';
import type { CustomTemplate, CustomTemplateDef, PartShape } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';
import { sheetContours } from './sheet-contour.ts';

const T = 'STAV-tvary-3d T2';
const PROFILES: Record<string, ProfileDef> = {
  ob: { id: 'ob', name: 'Obdélník', shape: { kind: 'param', form: 'rect', dims: { b: 40, h: 20 } } },
};
const one = (shape: unknown, extra: Record<string, unknown> = {}): CustomTemplateDef => ({
  name: 'Zkouška',
  markPrefix: 'Z',
  params: [],
  roles: [{ key: 'body', label: 'Těleso' }],
  parts: [{ id: 'a', name: 'A', role: 'body', shape: shape as PartShape, x: '0', y: '0', z: '0', ...extra }],
});
const issues = (d: CustomTemplateDef) =>
  evaluateTemplate(d, {}, PROFILES)
    .issues.map((i) => `${i.path}: ${i.message}`)
    .join('; ');
const bowlOf = (d: CustomTemplateDef, p = {}) => {
  const e = evaluateTemplate(d, p, PROFILES);
  expect(e.issues).toEqual([]);
  const s = e.solids.find((x) => x.mesh)!;
  return { e, s, mesh: s.mesh! };
};
/** Řez rovinou y = y0 při pohledu dozadu… vpravo x, nahoru z. */
const across = (y0: number): MeshView => ({ flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y - y0 });
const rect = [
  [10, 0],
  [30, 0],
  [30, 20],
  [10, 20],
];

describe(`${T}: rotace`, () => {
  it(`${T} / 1: kulaté umyvadlo ø 420 × 140 – obálka, uzavřená síť, řez středem je stěna mísy se zaobleným okrajem`, () => {
    const { e, mesh } = bowlOf(ROUND_BASIN);
    expect(e.envelope).toEqual({ w: 420, d: 420, h: 140 });
    expect(isClosedMesh(mesh)).toBe(true);
    expect(meshVolume(mesh)).toBeGreaterThan(1e6);
    expect(mesh.triangles.length / 3).toBeLessThan(6000);
    const cut = cutMesh(mesh, across(210));
    expect(cut).toHaveLength(1);
    expect(cut[0]!.holes).toEqual([]);
    const top = cut[0]!.outer.filter((p) => p.y > 133);
    // Okraj tloušťky 14: vrchol v ose stěny, na každé straně víc bodů oblouku.
    expect(Math.max(...top.map((p) => p.y))).toBeCloseTo(140, 1);
    expect(top.length).toBeGreaterThan(8);
    expect(polygonsArea(cut)).toBeLessThan(420 * 140 * 0.35);
  });

  it(`${T} / 2: oválné umyvadlo = stejný profil s měřítkem kolmo na osu, 560 × 400; míry se mění`, () => {
    const { e } = bowlOf(OVAL_BASIN);
    expect(e.envelope.w).toBeCloseTo(560, 6);
    expect(e.envelope.d).toBeCloseTo(400, 6);
    expect(bowlOf(OVAL_BASIN, { hloubka: 450 }).e.envelope.d).toBeCloseTo(450, 6);
  });

  it(`${T} / 3: rotace o 180° = půlka s rovnými čely, začátek otočí; profil knihovny s odsazením = prstenec`, () => {
    const full = bowlOf(one({ kind: 'revolve', axis: 'z', profile: { points: rect } }));
    const half = bowlOf(one({ kind: 'revolve', axis: 'z', angle: 180, profile: { points: rect } }));
    expect(isClosedMesh(half.mesh)).toBe(true);
    expect(meshVolume(half.mesh)).toBeCloseTo(meshVolume(full.mesh) / 2, 3);
    expect(half.s.y).toBeCloseTo(0, 6);
    expect(half.s.dy).toBeCloseTo(30, 6);
    const turned = bowlOf(
      one({ kind: 'revolve', axis: 'z', angle: 180, start: 180, profile: { points: rect } }),
    );
    expect(turned.s.y).toBeCloseTo(-30, 6);
    const ring = bowlOf(one({ kind: 'revolve', axis: 'z', offset: 100, profile: { profileId: 'ob' } }));
    expect(ring.s.dx).toBeCloseTo(280, 6);
    const cut = cutMesh(ring.mesh, across(0));
    expect(cut).toHaveLength(2);
    expect(polygonsArea(cut)).toBeCloseTo(2 * 40 * 20, 3);
  });

  it(`${T} / 3: půlka – čela v jedné rovině nemají na ose hranu; u jiného úhlu na ose hrana je`, () => {
    const bowl = [
      [0, 0],
      [80, 0],
      [80, 60],
      [60, 60],
      [60, 20],
      [0, 20],
    ];
    const axisEdges = (angle: number) => {
      const { mesh } = bowlOf(one({ kind: 'revolve', axis: 'z', angle, profile: { points: bowl } }));
      const axis = (i: number) => Math.hypot(mesh.points[i]!.x, mesh.points[i]!.y) < 1e-6;
      return mesh.edges.flatMap((e) => e.slice(1).filter((b, i) => axis(e[i]!) && axis(b))).length;
    };
    expect(axisEdges(180)).toBe(0);
    expect(axisEdges(90)).toBeGreaterThan(0);
  });

  it(`${T} / 4: osa y a x – prstenec stojí, výška profilu jde po ose`, () => {
    const s = (axis: string) => bowlOf(one({ kind: 'revolve', axis, profile: { points: rect } })).s;
    expect(s('y')).toMatchObject({ y: 0, dy: 20 });
    expect(s('y').dz).toBeCloseTo(60, 6);
    expect(s('x')).toMatchObject({ x: 0, dx: 20 });
    expect(s('x').dy).toBeCloseTo(60, 6);
  });

  it(`${T} / 5: chyby s cestou – profil přes osu, úhel, měřítko, neznámý profil, dílky, hrany, výřez`, () => {
    const shape = (x: object) => ({ kind: 'revolve', axis: 'z', profile: { points: rect }, ...x });
    expect(issues(one(shape({ offset: -15 })))).toMatch(
      /parts\[0\]\.shape\.profile: profil přechází přes osu rotace o 5 mm/,
    );
    expect(issues(one(shape({ angle: 400 })))).toMatch(/shape\.angle: úhel rotace 400° – musí být 1…360°/);
    expect(issues(one(shape({ scale: [1, 0] })))).toMatch(/shape\.scale\[1\]: měřítko 0/);
    expect(issues(one(shape({ scale: [1] })))).toMatch(/shape\.scale: měřítko kolmo na osu/);
    expect(issues(one(shape({ profile: { profileId: 'nic' } })))).toMatch(
      /shape\.profile\.profileId: profil nic/,
    );
    expect(issues(one(shape({ segments: 4 })))).toMatch(/shape\.segments: počet dílků 4 – celé číslo 8…128/);
    expect(issues(one(shape({ edges: [9] })))).toMatch(/shape\.edges: .*0…3/);
    expect(issues(one(shape({ edges: [1], profile: { profileId: 'ob' } })))).toMatch(
      /shape\.edges: .*jen u profilu z bodů/,
    );
    expect(issues(one(shape({ axis: 'q' })))).toMatch(/shape\.axis/);
    expect(issues(one(shape({}), { role: 'výřez' }))).toMatch(/výřez umí kvádr/);
    const handle = { ...one(shape({})), mounts: ['front'], function: 'hardware' } as CustomTemplateDef;
    expect(issues(handle)).toMatch(/úchytka čela zatím rotaci a trubku neumí/);
  });

  it(`${T} / 5: součet trojúhelníků kusu nad limit je chyba u dílu, který ho překročí`, () => {
    const many = one(
      { kind: 'revolve', axis: 'z', segments: 128, profile: { points: rect } },
      { repeat: { count: 25, dz: 30 } },
    );
    expect(issues(many)).toMatch(/parts\[0\]\.shape: sítě kusu mají přes 20000 trojúhelníků/);
  });

  it(`${T} / 6: evaluate nevypisuje síť, jen počet trojúhelníků; flex zkouší rozsahy; popis jazyka tvary zná`, () => {
    const f = fixture();
    const r = itemTemplateEvaluate.run(f.model, { definition: ROUND_BASIN }) as {
      parts: Record<string, unknown>[];
    };
    expect(r.parts[0]).toMatchObject({ kind: 'revolve', triangles: expect.any(Number) as number });
    expect(r.parts[0]).not.toHaveProperty('mesh');
    expect(JSON.stringify(r).length).toBeLessThan(20_000);
    expect(flexTemplate(ROUND_BASIN)).toMatchObject({ ok: true });
    expect(flexTemplate(OVAL_BASIN)).toMatchObject({ ok: true });
    const text = JSON.stringify(itemTemplateLanguage.run(f.model, {}));
    expect(text).toMatch(/kind: \\"revolve\\"/);
    expect(text).toMatch(/kind: \\"tube\\"/);
  });

  it(`${T} / 7: půdorys – hrubá jen silueta, střední i vnitřní hrana okraje (edges), zakrytá pata se nekreslí`, () => {
    const d = one(
      {
        kind: 'revolve',
        axis: 'z',
        profile: {
          points: [
            [0, 0],
            [60, 0],
            [100, 100],
            [80, 100],
            [50, 10],
            [0, 10],
          ],
        },
      },
      { x: 100, y: 100 },
    );
    const plan = customItemTemplate(d as CustomTemplate).build({}).plan;
    const radii = (ls: typeof plan.coarse) =>
      ls.flatMap((l) =>
        'points' in l ? [Math.round(Math.hypot(l.points[0]!.x - 100, l.points[0]!.y - 100))] : [],
      );
    expect(radii(plan.coarse)).toEqual([100]);
    expect(radii(plan.medium).sort((a, b) => b - a)).toEqual([100, 80, 50]);
    expect(plan.medium.every((l) => !('closed' in l) || l.closed)).toBe(true);
  });

  it(`${T} / 7: půdorys – výpust uvnitř otevřené mísy je vidět, díl pod mísou je zakrytý`, () => {
    const { plan } = customItemTemplate(ROUND_BASIN as CustomTemplate).build({});
    const rings = (ls: typeof plan.medium, role: string) =>
      ls.flatMap((l) => {
        if (!('points' in l) || l.kind === 'fill' || l.role !== role) return [];
        const p = l.points[0]!;
        return [Math.round(Math.hypot(p.x - 210, p.y - 210))];
      });
    expect(rings(plan.medium, 'inner')).toContain(32);
    expect(rings(plan.fine, 'hidden')).not.toContain(32);
    const foot: CustomTemplateDef = {
      ...ROUND_BASIN,
      parts: ROUND_BASIN.parts.map((p) => (p.id === 'v' ? { ...p, z: '0', dz: '4' } : p)),
    };
    const under = customItemTemplate(foot as CustomTemplate).build({}).plan;
    expect(rings(under.medium, 'inner')).not.toContain(32);
    expect(rings(under.fine, 'hidden')).toContain(32);
  });

  it(`${T} / 2: oblouky profilu leží na stejné křivce jako u obrysu, jen řidčeji`, () => {
    const c = {
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 80 },
        { x: 0, y: 80 },
      ],
      bulges: [0.3, -0.2, 1, 0],
    };
    const own = arcPoints(c.points, c.bulges);
    expect(signedArea(own.points) / signedArea(ringPolygon(c))).toBeCloseTo(1, 1);
    expect(own.points.length).toBeLessThan(ringPolygon(c).length);
    expect(own.start.map((i) => own.points[i])).toEqual(c.points);
  });

  it(`${T} / 6: profil z výkresu ($sheet) – body [poloměr, výška] bez převrácení; dva kusy sdílejí síť`, () => {
    const sheet = { points: rect.map(([x, y]) => ({ x, y })), bulges: [0, 0, 0, 0] };
    const { def } = sheetContours(one({ kind: 'revolve', axis: 'z', profile: sheet }));
    expect(def.parts[0]!.shape).toMatchObject({ profile: { points: rect } });
    const f = fixture();
    const [tid] = f.run('itemTemplate.create', { definition: ROUND_BASIN });
    const put = (x: number, rotation: number) => {
      const [id] = f.run('item.place', {
        template: tid,
        storeyId: f.storeyId,
        point: { x, y: 0 },
        mount: { kind: 'free' },
      });
      f.run('item.update', { itemId: id, rotation });
      return f.model.items[id as string]!;
    };
    const [a, b] = [put(0, 0), put(1000, 45)];
    const t = f.model.itemTemplates[tid as string]!;
    const mesh = (p: typeof a) => customItemTemplate(t, f.model.profiles).build(p.params).boxes[0]!.mesh;
    expect(mesh(a)).toBeDefined();
    expect(mesh(a)).toBe(mesh(b));
  });
});
