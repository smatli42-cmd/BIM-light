// Detail paty: izolace základu navazuje na sokl stěny (docs/navrh-zaklady.md kap. 4, etapa Z4, maketa R1).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { drawnFoundation } from '../testing/drawn-foundation.ts';
import { solvedFooting } from './foundation.ts';
import { footingDetail } from './section-detail.ts';

const N = 'navrh-zaklady Z4';

function detail() {
  const h = drawnFoundation();
  const [sectionId = ''] = h.run('section.create', {
    start: vec(-1500, 2000),
    end: vec(2000, 2000),
    scale: 20,
    styleId: h.style('Projekt'),
  });
  /** Obdélníky šrafy v řezu: [x0, z0, x1, z1]. */
  const boxes = (hatch: string) =>
    drawSection(h.model, sectionId).primitives.flatMap((p) => {
      if (p.kind !== 'hatch' || p.hatch.id !== `hatch.${hatch}`) return [];
      const [xs, ys] = [p.polygon.map((q) => q.x), p.polygon.map((q) => q.y)];
      return [[Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round)];
    });
  return Object.assign(h, { sectionId, boxes });
}

describe(`${N}/4: detail paty 1 : 20`, () => {
  it(`${N}/4: hydroizolace pod stěnou a na soklu na sebe navazuje od pasu po sokl`, () => {
    const h = detail();
    const list = h.boxes('izolace-voda');
    const upright = list.filter((b) => b[2]! - b[0]! <= 5);
    const flat = list.filter((b) => b[3]! - b[1]! <= 5);
    expect(flat.length).toBeGreaterThan(0);
    // Svislá část bez mezery od vrchu pasu (−800) po vrch soklu.
    const spans = upright.map((b) => [b[1]!, b[3]!]).sort((a, b) => a[0]! - b[0]!);
    expect(spans[0]![0]).toBe(-800);
    for (let i = 1; i < spans.length; i++) expect(spans[i]![0]).toBeLessThanOrEqual(spans[i - 1]![1]!);
    expect(spans.at(-1)![1]).toBeGreaterThanOrEqual(150);
    // Vodorovná pod stěnou se svislé dotýká a leží v její výšce.
    const x = upright[0]!;
    expect(new Set(upright.map((b) => `${b[0]},${b[2]}`)).size).toBe(1);
    expect(flat.some((b) => b[0]! <= x[2]! && b[2]! >= x[0]! && b[1]! >= -800 && b[3]! <= 150)).toBe(true);
  });

  it(`${N}/4: sokl z XPS pokračuje na bednění až na pas a drží líc soklu stěny`, () => {
    const h = detail();
    const xps = h.boxes('tepelna-izolace').filter((b) => b[2]! - b[0]! === 120);
    expect(Math.min(...xps.map((b) => b[1]!))).toBe(-800);
    expect(Math.max(...xps.map((b) => b[3]!))).toBe(150);
    expect(new Set(xps.map((b) => `${b[0]},${b[2]}`)).size).toBe(1);
  });

  it(`${N}/4: izolaci mají jen pasy pod vnějšími stěnami, ručně jde zapnout a vypnout`, () => {
    const h = detail();
    const covered = (id: string) => (solvedFooting(h.model, id)?.cover.length ?? 0) > 0;
    expect([h.north, h.east, h.south, h.west].map(covered)).toEqual([true, true, true, true]);
    expect(covered(h.middle)).toBe(false);
    h.run('footing.setCovered', { footingIds: [h.north], covered: false });
    h.run('footing.setCovered', { footingIds: [h.middle], covered: true });
    expect([covered(h.north), covered(h.middle)]).toEqual([false, true]);
    h.run('footing.setCovered', { footingIds: [h.north, h.middle], covered: null });
    expect([covered(h.north), covered(h.middle)]).toEqual([true, false]);
  });

  it(`${N}, maketa R1: panel Základ v řezu vypíše skladbu od stěny po zásyp a zná plochy vrstev`, () => {
    const h = detail();
    const d = footingDetail(h.model, h.sectionId)!;
    expect(d).toMatchObject({ footingId: h.west });
    expect(d.title).toMatch(/^pas Z1, deska /);
    const rows = Object.fromEntries(d.rows.map((r) => [r.key, r]));
    expect(rows['membrane']!.value).toBe('u desky, sokl +0,150');
    expect(rows['cover']!.value).toBe('XPS 120');
    expect(rows['formwork']!.value).toBe('300, 2 × 250');
    expect(rows['footing']!.value).toBe('600 × 500, C16/20');
    expect(rows['earth']!.value).toBe('FeZn 30 × 4');
    for (const r of d.rows) expect([r.key, r.shapes.length > 0]).toEqual([r.key, r.key !== 'backfill']);
    // Řez mimo základy nic nehlásí.
    const [away = ''] = h.run('section.create', { start: vec(-9000, 2000), end: vec(-8000, 2000) });
    expect(footingDetail(h.model, away)).toBeNull();
  });
});
