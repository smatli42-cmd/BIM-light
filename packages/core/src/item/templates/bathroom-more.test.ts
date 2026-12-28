// Zbylé předměty koupelny (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5; akceptační list
// STAV-zarizovaci-predmety Z5): výchozí míry z návrhu, tvar v celém rozsahu měr, značky z makety, dvě mísy.
import { beforeAll, describe, expect, it } from 'vitest';
import { loadTestKernel } from '../../testing/solid-kernel.ts';
import type { ItemParams, ItemTemplateId, SymbolShape } from '../types.ts';
import { TEMPLATES } from './index.ts';
import { fullParams } from './spec.ts';

const T = 'navrh-zarizovaci-predmety 4';
const IDS = [
  ...(['bidetWall', 'bidet', 'washbasinDouble'] as const),
  ...(['washbasinInset', 'bathtubFree', 'bathtubCorner'] as const),
] as const satisfies readonly ItemTemplateId[];
const params = (id: ItemTemplateId, p: ItemParams = {}) => ({ ...fullParams(TEMPLATES[id]), ...p });
const build = (id: ItemTemplateId, p: ItemParams = {}) => TEMPLATES[id].build(params(id, p));
const names = (id: ItemTemplateId, p: ItemParams = {}) => build(id, p).boxes.map((b) => b.name);
const size = (id: ItemTemplateId) => {
  const s = build(id);
  return [s.width, s.depth, s.height];
};
const pointsOf = (l: SymbolShape) =>
  l.kind === 'arc'
    ? [-l.r, l.r].map((r) => ({ x: l.center.x + r, y: l.center.y + r }))
    : 'points' in l
      ? l.points
      : [];
const circles = (id: ItemTemplateId, r: number) =>
  build(id).plan.fine.flatMap((l) => (l.kind === 'arc' && l.r === r ? [[l.center.x, l.center.y]] : []));

beforeAll(loadTestKernel);

describe(`${T}: zbylé předměty koupelny`, () => {
  it(`${T}: výchozí míry – bidet 360 × 530 s hranou 430, dvojumyvadlo 1 200 × 480, vany 1 700 × 780 a 1 400 × 1 400`, () => {
    expect(size('bidetWall')).toEqual([360, 530, 430]);
    expect(size('bidet')).toEqual([360, 530, 430]);
    expect(size('washbasinDouble')).toEqual([1200, 480, 850]);
    expect(size('washbasinInset').slice(0, 2)).toEqual([520, 380]);
    expect(size('bathtubFree').slice(0, 2)).toEqual([1700, 780]);
    expect(size('bathtubCorner').slice(0, 2)).toEqual([1400, 1400]);
  });

  it(`${T}: závěsný bidet nesahá na podlahu, stojící ano; baterie jde vypnout`, () => {
    const low = (id: ItemTemplateId) => build(id).boxes.find((b) => b.name === 'Mísa')!.z;
    expect(low('bidetWall')).toBeGreaterThan(100);
    expect(low('bidet')).toBeCloseTo(0, 3);
    expect(names('bidet')).toContain('Baterie');
    expect(names('bidet', { tap: 0 })).not.toContain('Baterie');
  });

  it(`${T}: dvojumyvadlo má dvě mísy, dvě baterie a dva sifony na osách 300 od středu`, () => {
    const s = build('washbasinDouble');
    const mid = (name: string) =>
      s.boxes.filter((b) => b.name === name).map((b) => Math.round(b.x + b.dx / 2));
    for (const name of ['Baterie', 'Výpust', 'Sifon']) expect([name, mid(name)]).toEqual([name, [300, 900]]);
    const slab = s.boxes.find((b) => b.name === 'Umyvadlo')!;
    const area = (z: number) =>
      new Set(slab.mesh!.points.filter((p) => Math.abs(p.z - z) < 0.5).map((p) => p.x > 600)).size;
    // Dno mísy je 130 pod hranou v obou polovinách, tedy obě jsou opravdu vyříznuté.
    expect(area(850 - 130)).toBe(2);
    expect(circles('washbasinDouble', 23)).toEqual([
      [300, 275],
      [900, 275],
    ]);
  });

  it(`${T}: zapuštěné umyvadlo je ovál s okrajem 20 nad deskou, výřez je také ovál`, () => {
    const t = TEMPLATES.washbasinInset;
    expect(t.seating?.kinds[0]).toBe('recessed');
    expect(t.seating?.above?.(params('washbasinInset'))).toBe(20);
    const ring = build('washbasinInset').plan.coarse.flatMap(pointsOf);
    for (const p of ring) expect(((p.x - 260) / 260) ** 2 + ((p.y - 190) / 190) ** 2).toBeCloseTo(1, 2);
  });

  it(`${T}: rohová vana má roh vlevo vzadu rovný a oblouk do místnosti`, () => {
    const ring = build('bathtubCorner').plan.coarse.flatMap(pointsOf);
    const far = Math.max(...ring.map((p) => p.x + p.y));
    expect(Math.min(...ring.map((p) => p.x + p.y))).toBeCloseTo(0, 0);
    // Oblouk poloměru 900 se středem 500, 500.
    expect(far).toBeCloseTo(1000 + 900 * Math.SQRT2, 0);
  });

  it(`${T}: IFC – bidet BIDET, umyvadla WASHHANDBASIN, vany BATH, značení BI, U a VA`, () => {
    const of = (id: ItemTemplateId) => [TEMPLATES[id].ifcPredefined, TEMPLATES[id].markPrefix];
    expect(IDS.map(of)).toEqual([
      ['BIDET', 'BI'],
      ['BIDET', 'BI'],
      ['WASHHANDBASIN', 'U'],
      ['WASHHANDBASIN', 'UD'],
      ['BATH', 'VA'],
      ['BATH', 'VA'],
    ]);
    for (const id of IDS) expect(TEMPLATES[id].function).toBe('fixture');
  });

  for (const id of IDS)
    it(`${T}: ${TEMPLATES[id].name} – tvar vyjde v krajních mírách, značka přibývá a nepřesáhne kus`, () => {
      const t = TEMPLATES[id];
      const list = t.params.filter((x) => x.min !== undefined);
      const all = (k: 'min' | 'max') => Object.fromEntries(list.map((x) => [x.key, x[k]!]));
      const ends = list.flatMap((x) => [{ [x.key]: x.min! }, { [x.key]: x.max! }]);
      const mixed = ends.flatMap((e) => [
        { ...all('min'), ...e },
        { ...all('max'), ...e },
      ]);
      for (const p of [{}, all('min'), all('max'), ...ends, ...mixed]) {
        const problem = t.check(params(id, p));
        if (problem) expect(problem, JSON.stringify(p)).toMatch(/osa odpadu musí být pod/);
        else {
          const s = build(id, p);
          expect(s.boxes.some((b) => b.role === 'body' && b.mesh)).toBe(true);
          const n = (['coarse', 'medium', 'fine'] as const).map((k) => s.plan[k].length);
          expect(n[0]! < n[1]! && n[1]! < n[2]!, JSON.stringify(p)).toBe(true);
          for (const q of s.plan.fine.flatMap(pointsOf)) {
            expect(q.x > -1 && q.x < s.width + 1, JSON.stringify([p, q])).toBe(true);
            expect(q.y > -1 && q.y < s.depth + 1, JSON.stringify([p, q])).toBe(true);
          }
        }
      }
    }, 60_000);
});
