// Zemnicí pásek (docs/navrh-zaklady.md kap. 6, etapa Z4): délka ve výkazu, vývody, vypnutí u typu i ve stylu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { drawSection } from '../section/draw.ts';
import { drawnFoundation, roleOf } from '../testing/drawn-foundation.ts';

const N = 'navrh-zaklady Z4/5';

function strip() {
  const h = drawnFoundation();
  const [id = ''] = h.run('schedule.create', { name: 'Výkaz základů', source: 'footings' });
  const row = () =>
    computeSchedule(h.model, h.model.schedules[id]!)
      .rows.flatMap((r) => (r.kind === 'item' ? [r.cells as Record<string, string | number>] : []))
      .find((r) => String(r['element']).startsWith('zemnicí pásek'));
  const drawn = () => h.draw().filter((p) => p.kind === 'line' && /zemnicí/.test(roleOf(p) ?? ''));
  const typeId = h.model.footings[h.north]!.typeId;
  return Object.assign(h, { row, drawn, typeId });
}

describe(`${N}: zemnicí pásek`, () => {
  it(`${N}: výkaz má délku pásku v osách pasů`, () => {
    const h = strip();
    // Obvod v osách 2 × (11 130 + 8 230) a střední pas 11 130 mm.
    expect(h.row()).toMatchObject({ length: 49.85, size: '30 × 4' });
    expect(h.drawn().length).toBeGreaterThan(0);
  });

  it(`${N}: vypnutí u typu ho odebere z výkazu i z kresby`, () => {
    const h = strip();
    h.run('footingType.update', { typeId: h.typeId, earthStrip: null });
    expect(h.row()).toBeUndefined();
    expect(h.drawn()).toHaveLength(0);
  });

  it(`${N}: vypnutí ve stylu ho jen nekreslí, ve výkazu zůstane`, () => {
    const h = strip();
    h.run('display.setItems', { styleId: h.plan().styleId, items: { 'footing.earth': { visible: false } } });
    expect(h.drawn()).toHaveLength(0);
    expect(h.row()).toMatchObject({ length: 49.85 });
  });

  it(`${N}: vývod má kroužek, bez pásku v typu se odmítne`, () => {
    const h = strip();
    const before = h.drawn().length;
    h.run('footing.setEarthOutlets', { footingId: h.south, at: [300, 5000] });
    expect(h.drawn().length).toBe(before + 2);
    h.run('footingType.update', { typeId: h.typeId, earthStrip: null });
    const r = h.editor.execute('footing.setEarthOutlets', { footingId: h.south, at: [300] });
    expect(r.ok ? '' : r.error.message).toMatch(/pásek nemá/);
  });

  it(`${N}: v řezu leží 50 mm nad základovou spárou a je vidět nad šrafou betonu`, () => {
    const h = strip();
    const [id = ''] = h.run('section.create', { start: vec(-1500, 2000), end: vec(2000, 2000), scale: 20 });
    const cut = drawSection(h.model, id).primitives.filter(
      (p) => roleOf(p) === 'zemnicí pásek' && p.kind === 'line',
    );
    const ys = cut.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => Math.round(q.y)) : []));
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([-1250, -1220]);
  });
});
