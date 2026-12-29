// Rozsah kresby na výkrese a opakované kreslení (dům s podkrovím, fronta-nalezu-2 DP-7, DP-10).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { fixture } from '../testing/fixture.ts';
import { composeSheet } from './compose.ts';
import { envelope, sourceBox, sourceDrawing } from './source.ts';

const text = (extra: Partial<Extract<Primitive, { kind: 'text' }>>): Primitive => ({
  ...{ kind: 'text', at: vec(0, 0), text: '+8,135', heightMm: 2.5, angle: 0, color: '#000000' },
  ...{ source: { role: 'výšková kóta' } },
  ...extra,
});

describe('fronta-nalezu-2 / DP-7: rozsah kresby obsahuje celé texty', () => {
  it('text vlevo zarovnaný, na střed i svislý se vejde celý', () => {
    const left = envelope({ scale: 50, primitives: [text({ align: 'left' })] });
    expect(left?.min.x).toBeCloseTo(0, 6);
    expect(left?.max.x).toBeGreaterThan(6 * 2.5 * 50 * 0.5);
    expect(left?.max.y).toBeGreaterThan((2.5 * 50) / 2);
    const mid = envelope({ scale: 50, primitives: [text({})] });
    expect(mid?.min.x).toBeCloseTo(-(mid?.max.x ?? 0), 6);
    const up = envelope({ scale: 50, primitives: [text({ angle: Math.PI / 2, align: 'left' })] });
    expect(up?.max.y).toBeCloseTo(left?.max.x ?? 0, 6);
  });

  it('kontrola výstupů V-9: velká a široká písmena rámeček neuřízne (šířky výkresového písma)', () => {
    // Skutečná šířka v násobcích výšky z osifont.ttf.
    for (const [t, real] of [
      ['A', 0.83],
      ['W', 1.03],
      ['ŠATNA', 3.92],
      ['Komora', 4.18],
    ] as const) {
      const box = envelope({ scale: 50, primitives: [text({ text: t, align: 'left' })] });
      expect((box?.max.x ?? 0) / 125, t).toBeGreaterThan(real);
    }
  });
});

describe('fronta-nalezu-2 / DP-10: pohledy se při práci s listem nekreslí znovu', () => {
  it('umístění, posun a ořez kresby už nakreslený řez znovu nekreslí; změna stavby ano', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(6000, 0));
    f.line(vec(0, 0), vec(0, 5000));
    const [south, east] = Object.values(f.model.sections);
    const source = { kind: 'section', id: south?.id ?? '' } as const;
    const [sheetId = ''] = f.run('sheet.create', { name: 'List', format: { key: 'A2', landscape: true } });
    const [drawingId] = f.run('sheet.place', { sheetId, source });
    const before = workCounts();
    f.run('sheet.moveDrawing', { sheetId, drawingId, at: vec(200, 200) });
    f.run('sheet.cropDrawing', { sheetId, drawingId, crop: { min: vec(0, 0), max: vec(3000, 2000) } });
    composeSheet(f.model, sheetId);
    expect(workSince(before).sectionDrawing).toBe(0);
    f.run('sheet.place', { sheetId, source: { kind: 'section', id: east?.id } });
    expect(workSince(before).sectionDrawing).toBe(1);

    const old = sourceBox(f.model, source);
    f.run('wall.setHeight', {
      wallIds: [wall],
      height: { baseOffset: 0, top: { kind: 'height', value: 5000 } },
    });
    expect(sourceBox(f.model, source)).not.toEqual(old);
    expect(sourceDrawing(f.model, source)).not.toBeNull();
  });
});
