// Scéna „kreslo-usak“ (STAV-tvary-3d J, P, L): čalouněné křeslo ze sloučených dílů, přechodů po dráze a lemů drží míry
// předlohy, tělesa jsou uzavřená bez přeložených plošek v celém rozsahu měr a kresba má jeden obrys v řezu.
import { beforeAll, describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { evaluateTemplate } from '../item-template/evaluate-template.ts';
import { caseProblems, extreme, flexCases } from '../item-template/flex.ts';
import { itemOutline, itemShape } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import { meshProblem } from '../mesh/check.ts';
import type { TriMesh } from '../mesh/types.ts';
import type { Model } from '../model/index.ts';
import { sectionContent } from '../section/content.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import { buildSample, findSample } from './index.ts';
import { WING_CHAIR } from './item-template-usak.ts';

const T = 'STAV-tvary-3d křeslo ušák';

type P = { readonly x: number; readonly y: number };
/** Vypuklé obrysy se neprotínají: existuje dělicí směr kolmý na některou hranu. */
const apart = (a: readonly P[], b: readonly P[]): boolean =>
  [a, b].some((poly) =>
    poly.some((p, i) => {
      const q = poly[(i + 1) % poly.length]!;
      const along = (r: P) => (r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x);
      const [u, v] = [a.map(along), b.map(along)];
      return Math.max(...u) < Math.min(...v) || Math.max(...v) < Math.min(...u);
    }),
  );

/** Počet hran, na kterých se povrch přeloží sám na sebe (sousední plošky míří proti sobě). Proužky do 2,5 mm se nepočítají. */
function folded(m: TriMesh): number {
  const seen = new Map<string, Vec3>();
  let count = 0;
  for (let i = 0; i + 2 < m.triangles.length; i += 3) {
    const v = [0, 1, 2].map((k) => m.triangles[i + k]!);
    const [a, b, c] = v.map((k) => m.points[k]!) as [Vec3, Vec3, Vec3];
    const [p, q] = [b, c].map((x) => ({ x: x.x - a.x, y: x.y - a.y, z: x.z - a.z })) as [Vec3, Vec3];
    const n = { x: p.y * q.z - p.z * q.y, y: p.z * q.x - p.x * q.z, z: p.x * q.y - p.y * q.x };
    const l = Math.hypot(n.x, n.y, n.z);
    const longest = Math.max(
      ...[p, q, { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z }].map((e) => Math.hypot(e.x, e.y, e.z)),
    );
    if (l < 2.5 * longest) continue;
    const u = { x: n.x / l, y: n.y / l, z: n.z / l };
    v.forEach((from, k) => {
      const to = v[(k + 1) % 3]!;
      const other = seen.get(`${to}-${from}`);
      if (other && other.x * u.x + other.y * u.y + other.z * u.z < -0.9) count++;
      seen.set(`${from}-${to}`, u);
    });
  }
  return count;
}

describe(`${T}: ukázka`, () => {
  let m: Model;
  let items: Item[];
  beforeAll(async () => {
    await loadTestKernel();
    m = buildSample(findSample('kreslo-usak')!, sequentialIds());
    items = Object.values(m.items);
  }, 60_000);

  it(`${T}: obálka 880 × 800 × 1050 a přední hrana sedáku 430`, () => {
    for (const i of items) {
      const s = itemShape(m, i)!;
      expect([s.width, s.depth, s.height].map(Math.round)).toEqual([880, 800, 1050]);
    }
    const seat = evaluateTemplate(WING_CHAIR, {}).solids.find((s) => s.part === 'sedak')!;
    expect(Math.abs(seat.z + seat.dz - 430)).toBeLessThan(5);
  });

  it(`${T}: boky, uši a záda jsou jedno těleso, lem je vlastní šňůra a mírou 0 zmizí`, () => {
    const parts = (lem: number) => evaluateTemplate(WING_CHAIR, { lem }).solids.map((s) => s.part);
    const own = parts(7);
    expect(own.filter((p) => ['bok-l', 'bok-p', 'ucho', 'zada'].includes(p))).toEqual(['bok-l']);
    expect(own.filter((p) => p.startsWith('lem'))).toHaveLength(6);
    expect(parts(0).filter((p) => p.startsWith('lem'))).toEqual([]);
  });

  it(`${T}: tělesa jsou uzavřená a povrch se nikde nepřekládá, ani na mezích měr`, () => {
    const params = WING_CHAIR.params ?? [];
    const all = (side: 'min' | 'max') => Object.fromEntries(params.map((p) => [p.key, extreme(p, side)]));
    for (const own of [{}, { hloubka: 740 }, { noha: 150 }, { područka: 620 }, all('min'), all('max')]) {
      const e = evaluateTemplate(WING_CHAIR, own);
      expect(e.issues, JSON.stringify(own)).toEqual([]);
      const meshes = e.solids.flatMap((s) => (s.mesh ? [s.mesh] : []));
      expect(meshes.map(meshProblem).filter((x) => x !== null)).toEqual([]);
      expect(meshes.map(folded), JSON.stringify(own)).toEqual(meshes.map(() => 0));
    }
  });

  // Každý případ zkoušky rozsahů (itemTemplate.flex) zvlášť: křeslo se počítá skoro půl vteřiny a případů je přes dvacet.
  const isDefault = (c: { label: string }) => c.label.includes('(výchozí)');
  const cases = flexCases(WING_CHAIR.params ?? []).filter(
    // Výchozí hodnota každé míry je tentýž případ, stačí jednou.
    (c, i, all) => !isDefault(c) || i === all.findIndex(isDefault),
  );
  it.each(cases)(`${T}: míry jdou měnit v celém rozsahu – $label`, ({ params }) => {
    expect(caseProblems(WING_CHAIR, evaluateTemplate(WING_CHAIR, params))).toEqual([]);
  });

  it(`${T}: model je celistvý, křesla nenarážejí do sebe ani do stěn`, () => {
    expect(checkIntegrity(m)).toEqual([]);
    const [a, b] = items.map((i) => itemOutline(m, i));
    expect(apart(a!, b!)).toBe(true);
    for (const p of [...a!, ...b!]) {
      expect(p.x).toBeGreaterThanOrEqual(300);
      expect(p.y).toBeLessThanOrEqual(2500);
    }
  });

  it(`${T}: řez středem je jeden souvislý obrys čalounění bez dutin`, () => {
    const cut = Object.values(m.sections).find((s) => s.name === 'Řez křeslem')!;
    const own = sectionContent(m, cut).cut.filter((r) => items.some((i) => i.id === r.elementId));
    expect(own).toHaveLength(1);
  });
});
