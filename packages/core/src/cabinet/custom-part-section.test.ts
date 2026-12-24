// Vlastní díly nábytku v kresbě (docs/STAV-tvary-3d.md, D 6): půdorys pod deskou skrytými čarami, pohled jedním
// obrysem bez švů, řez šrafovaným kusem, obrysy pro porovnání s PDF.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import { signedArea } from '../slab/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cabinetSectionCut, cabinetSectionProjection } from './section.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-tvary-3d / D 6';

function scene(line: { start: Vec2; end: Vec2 }, kind: 'elevation' | 'section', template = 'x-frame') {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0), width: 1800, depth: 800, height: 750 };
  const [id] = f.run('cabinet.createTable', { ...at, basePart: { template } });
  const [sid] = f.run('section.create', { ...line, direction: 'left', kind });
  const s = f.model.sections[sid as string]!;
  const frame = effectiveFrame(f.model.sectionPresets, s);
  const c = f.model.cabinets[id as string] as Cabinet;
  return { f, id: id as string, sid: sid as string, s, frame, c };
}
/** Pohled z boku stolu (směr +x) a svislý řez příčně, 90 mm od kraje = jeklem první podnože. */
const SIDE = { start: vec(-1000, 2000), end: vec(-1000, -2000) };
const THROUGH = { start: vec(90, 2000), end: vec(90, -2000) };

const area = (r: readonly Vec2[]) => Math.abs(signedArea(r));
const own = (ps: readonly Primitive[], id: string) => ps.filter((p) => p.source.elementId === id);

describe(`${P}: kresba vlastních dílů`, () => {
  it(`${P}: pohled z boku – kříž rámu X je jeden obrys o 12 bodech bez švů mezi kusy`, () => {
    const { f, c, frame, s } = scene(SIDE, 'elevation');
    const shapes = cabinetSectionProjection(f.model, c, frame, s).flatMap((p) => p.shapes);
    const cross = shapes.filter((x) => x.outer.length === 12 && !x.holes.length);
    expect(cross).toHaveLength(2);
    // Dva šikmé jekly přes sebe: plocha menší než obdélník, větší než jeden pás.
    expect(area(cross[0]!.outer)).toBeGreaterThan(40 * 1000);
    expect(area(cross[0]!.outer)).toBeLessThan(0.5 * 700 * 725);
  });

  it(`${P}: řez jeklem – řezaný kus má plochu kříže a materiál podnože`, () => {
    const { f, c, frame, s } = scene(THROUGH, 'section');
    const pieces = cabinetSectionCut(f.model, c, frame, s);
    const metal = c.table?.baseTypeId && f.model.itemTypes[c.table.baseTypeId]?.materials.metal;
    expect(metal).toBeTruthy();
    const mine = pieces.filter((p) => p.materialId === metal);
    // Kříž a plech pod deskou.
    expect(mine).toHaveLength(2);
  });

  it(`${P}: všechny tři podrobnosti kreslí podnož v pohledu; v půdorysu pod deskou skrytou čarou, Projekt jen obrys stolu`, () => {
    const { f, id, sid } = scene(SIDE, 'elevation', 'trapezoid-frame');
    for (const detail of ['coarse', 'medium', 'fine'] as const) {
      const set = <T extends { local?: object }>(v: T) => ({ ...v, local: { ...v.local, detail } });
      const m = {
        ...f.model,
        sections: { ...f.model.sections, [sid]: set(f.model.sections[sid]!) },
        views: { ...f.model.views, [f.viewId]: set(f.model.views[f.viewId]!) },
      };
      const plan = own(drawView(m, f.viewId).primitives, id).filter((p) =>
        p.source.role.startsWith('vlastní díl'),
      );
      expect(plan.length > 0, detail).toBe(detail !== 'medium');
      for (const p of plan) if (p.kind === 'line') expect(p.stroke.lineType, detail).not.toBe('solid');
      expect(own(drawSection(m, sid).primitives, id).length, detail).toBeGreaterThan(3);
    }
  });

  it(`${P}: element.outline2d vrací podnož jako díl se jménem typu`, () => {
    const { f, id } = scene(SIDE, 'elevation');
    const r = f.editor.query('element.outline2d', { elementIds: [id], view: 'right' });
    expect(r.ok ? JSON.stringify(r.data) : r.error.message).toMatch(/Rám X/);
  });

  it(`STAV-tvary-3d L 4: lem na podnoži stolu se v pohledu řídí podrobností jako u předmětu`, () => {
    const { f, c, frame, s, sid } = scene(SIDE, 'elevation');
    const at = { x: 0, y: 0, z: 0 };
    const definition = {
      ...{ name: 'Podnož s lemem', markPrefix: 'PL', function: 'hardware', mounts: ['tableBase'] },
      params: [
        { key: 'šířka', label: 'Šířka', unit: 'mm', default: 600, min: 100, max: 3000 },
        { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 600, min: 100, max: 3000 },
        { key: 'výška', label: 'Výška', unit: 'mm', default: 700, min: 100, max: 2000 },
      ],
      roles: [{ key: 'kov', label: 'Kov' }],
      parts: [
        {
          ...{ ...at, id: 'sokl', name: 'Sokl', role: 'kov', shape: { kind: 'box' } },
          ...{ dx: 'šířka', dy: 'hloubka', dz: 'výška' },
        },
        {
          ...{ ...at, id: 'lem', name: 'Lem', role: 'kov' },
          shape: { kind: 'trim', on: 'sokl', d: 12, plane: { axis: 'z', at: 'výška / 2' } },
        },
      ],
    };
    const [template] = f.run('itemTemplate.create', { definition });
    f.run('cabinet.setTable', { cabinetId: c.id, basePart: { template } });
    const table = f.model.cabinets[c.id] as Cabinet;
    const drawn = (detail: 'coarse' | 'medium' | 'fine') => {
      const own = { ...s, local: { ...s.local, detail } };
      const m = { ...f.model, sections: { ...f.model.sections, [sid]: own } };
      const ps = cabinetSectionProjection(m, table, frame, own);
      const heights = ps.flatMap((p) =>
        p.shapes.map((x) => {
          const z = x.outer.map((q) => q.y);
          return Math.round(Math.max(...z) - Math.min(...z));
        }),
      );
      const marks = ps.flatMap((p) => ('marks' in p && Array.isArray(p.marks) ? p.marks : []));
      return { cord: heights.filter((h) => h < 14 && h > 9).length, marks: marks.length };
    };
    expect(drawn('fine').cord).toBe(1);
    expect(drawn('medium').cord).toBe(0);
    expect(drawn('coarse').cord).toBe(0);
    expect(drawn('medium').marks).toBeGreaterThan(drawn('coarse').marks);
  });
});
