// AI scénář RK7 (docs/standard-rucni-kresleni.md 2.6, 2.8, 2.9; akceptační list v docs/STAV-kresba-2d.md):
// dočasné kóty kresby, textu, značky a střechy, Rozmístit rovnoměrně a účaří textu – jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Dims {
  dims: { side: string; value: number; other: { kind: string; id: string } }[];
}
type P = { x: number; y: number };
const T = 'standard-rucni-kresleni';

function scene() {
  const c = start();
  const make = (name: string, p: object) =>
    must(c.ai.call<string[]>(name, { storeyId: c.storeyId, ...p })[0]);
  const draft = (shape: object) => make('draft.create', { shape });
  const line = (a: P, b: P) => draft({ kind: 'line', a, b });
  const text = (at: P, height = 2.5) => draft({ kind: 'text', at, text: 'Kuchyň', height });
  const ring = (x0: number, y0: number, x1: number, y1: number) => ({
    points: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
    bulges: [0, 0, 0, 0],
    closed: true,
  });
  const dims = (elementId: string) => c.ai.call<Dims>('element.tempDimensions', { elementId }).dims;
  const side = (id: string, s: string) => dims(id).find((d) => d.side === s);
  const set = (elementId: string, s: string, value: number) =>
    c.ai.raw('element.setDistance', { elementId, side: s, value });
  const shape = (id: string) => must(c.ai.model().drafts[id]).shape;
  return { ...c, make, draft, line, text, ring, dims, side, set, shape };
}

describe(`${T} 2.6: dočasné kóty 2D kresby, textu, značky a střechy`, () => {
  it(`${T} 2.6: čára 850 od stěny přepsaná na 1000 se posune o 150, stěna a druhá čára stojí`, () => {
    const c = scene();
    const walls = room(c);
    const other = c.line({ x: 500, y: 3000 }, { x: 4000, y: 3000 });
    const id = c.line({ x: 1000, y: 850 }, { x: 4000, y: 850 });
    const before = c.ai.model();
    expect(c.side(id, 'front')).toMatchObject({ value: 850, other: { kind: 'wall', id: walls[3] } });
    expect(c.side(id, 'back')).toMatchObject({ value: 2150, other: { kind: 'draft', id: other } });
    expect(c.set(id, 'front', 1000).ok).toBe(true);
    expect(c.shape(id)).toEqual({ kind: 'line', a: { x: 1000, y: 1000 }, b: { x: 4000, y: 1000 } });
    expect(c.ai.model().elements).toEqual(before.elements);
    expect(c.shape(other)).toEqual(before.drafts[other]?.shape);
    // Čára se měří jen kolmo; 0 = na líc.
    expect(
      c
        .dims(id)
        .map((d) => d.side)
        .sort(),
    ).toEqual(['back', 'front']);
    expect(c.set(id, 'front', 0).ok).toBe(true);
    expect(c.shape(id)).toMatchObject({ a: { y: 0 } });
  });

  it(`${T} 2.6: text se měří od vložného bodu, obdélník od obrysu, kružnice od obálky`, () => {
    const c = scene();
    room(c);
    const text = c.text({ x: 850, y: 2000 });
    expect(c.side(text, 'left')?.value).toBe(850);
    c.set(text, 'left', 1000);
    expect(c.shape(text)).toMatchObject({ at: { x: 1000, y: 2000 } });
    c.ai.call('draft.delete', { draftIds: [text] });
    const rect = c.draft({ kind: 'polyline', path: c.ring(850, 700, 1850, 1700) });
    expect(c.dims(rect).map((d) => [d.side, d.value])).toEqual([
      ['left', 850],
      ['right', 4150],
      ['front', 700],
      ['back', 2300],
    ]);
    const circle = c.draft({ kind: 'circle', center: { x: 4000, y: 1200 }, radius: 500 });
    expect(c.side(circle, 'left')).toMatchObject({ value: 1650, other: { kind: 'draft', id: rect } });
    c.set(circle, 'left', 1000);
    expect(c.shape(circle)).toMatchObject({ center: { x: 3350, y: 1200 } });
  });

  it(`${T} 2.6: šrafa s čárou na hraně se měří dál ke stěně; zamčená a navázaná kresba se nepohne`, () => {
    const c = scene();
    room(c);
    const hatch = c.draft({
      kind: 'hatch',
      ...{ boundary: c.ring(850, 500, 1850, 1500), holes: [], hatchId: null },
      ...{ hatchPen: 1, fillColor: '#dddddd', outline: true },
    });
    c.line({ x: 850, y: 500 }, { x: 850, y: 1500 });
    expect(c.side(hatch, 'left')).toMatchObject({ value: 850, other: { kind: 'wall' } });
    c.ai.call('draft.update', { draftIds: [hatch], locked: true });
    expect(c.set(hatch, 'left', 1000)).toMatchObject({ ok: false, error: { code: 'lock-violation' } });
  });

  it(`${T} 2.6: šikmá čára ke rovnoběžné čáře měří kolmou vzdálenost`, () => {
    const c = scene();
    c.line({ x: 0, y: 0 }, { x: 3000, y: 3000 });
    const k = 850 / Math.SQRT2;
    const id = c.line({ x: k, y: -k }, { x: 3000 + k, y: 3000 - k });
    const [d] = c.dims(id);
    expect(d?.value).toBeCloseTo(850, 3);
    c.set(id, must(d).side, 1000);
    const s = c.shape(id) as { a: P };
    expect(Math.hypot(s.a.x, s.a.y)).toBeCloseTo(1000, 3);
  });

  it(`${T} 2.6: značka měří od obrysu bloku`, () => {
    const c = scene();
    room(c);
    const blockId = must(
      c.ai.call<string[]>('block.create', { name: 'Kruh', purpose: 'symbol', units: 'model' })[0],
    );
    c.ai.call('draft.create', { blockId, shape: { kind: 'circle', center: { x: 0, y: 0 }, radius: 400 } });
    const id = c.make('symbol.place', { blockId, at: { x: 1250, y: 2000 } });
    expect(c.side(id, 'left')?.value).toBeCloseTo(850, 3);
    c.set(id, 'left', 1000);
    expect(c.ai.model().symbols[id]?.at.x).toBeCloseTo(1400, 3);
  });

  it(`${T} 2.6: střecha měří od referenční čáry ven, vlastní stěny pod ní nevadí`, () => {
    const c = scene();
    room(c);
    const wall = must(
      c.ai.call<string[]>('wall.chain', {
        storeyId: c.storeyId,
        typeId: c.typeId,
        points: [
          { x: 9150, y: -1000 },
          { x: 9150, y: 6000 },
        ],
      })[0],
    );
    const rect = { a: { x: -300, y: -300 }, b: { x: 6300, y: 4300 } };
    const typeId = must(Object.keys(c.ai.model().roofTypes)[0]);
    const id = c.make('roof.create', { rect, typeId, shape: 'gable', slope: 35 });
    const gap = must(c.side(id, 'right'));
    expect(gap.other).toEqual({ kind: 'wall', id: wall });
    c.set(id, 'right', gap.value - 150);
    const roof = c.ai.model().elements[id];
    expect(roof?.category === 'roof' && Math.min(...roof.outline.map((p) => p.x))).toBeCloseTo(-150, 3);
  });
});

describe(`${T} 2.8: Rozmístit rovnoměrně`, () => {
  it(`${T} 2.8: čtyři čáry – krajní stojí, mezery jsou stejné`, () => {
    const c = scene();
    const ids = [0, 1500, 2500, 6000].map((x) => c.line({ x, y: 0 }, { x, y: 2000 }));
    const r = c.ai.raw('selection.distribute', { draftIds: ids });
    expect(r.notes?.[0]).toMatch(/^Rozmístěno: mezera 2\s000 mm, krajní prvky stojí\.$/);
    expect(ids.map((id) => (c.shape(id) as { a: P }).a.x)).toEqual([0, 2000, 4000, 6000]);
  });

  it(`${T} 2.8: různě široké kusy mají stejné mezery, centre dá stejné rozteče`, () => {
    const c = scene();
    const box = (x0: number, x1: number) => c.draft({ kind: 'polyline', path: c.ring(x0, 0, x1, 500) });
    const ids = [box(0, 1000), box(1100, 1300), box(4000, 6000)];
    const left = (id: string | undefined) =>
      (c.shape(must(id)) as unknown as { path: { points: P[] } }).path.points[0]?.x;
    c.ai.call('selection.distribute', { draftIds: ids });
    expect(left(ids[1])).toBeCloseTo(2400, 6);
    c.ai.call('selection.distribute', { draftIds: ids, by: 'centre' });
    expect(left(ids[1])).toBeCloseTo(2650, 6);
  });

  it(`${T} 2.8: šikmá řada textů zůstane v přímce, dva prvky a plná řada se odmítnou`, () => {
    const c = scene();
    const ids = [c.text({ x: 0, y: 0 }), c.text({ x: 500, y: 500 }), c.text({ x: 3000, y: 3000 })];
    c.ai.call('selection.distribute', { draftIds: ids });
    const at = (c.shape(must(ids[1])) as { at: P }).at;
    expect([at.x, at.y]).toEqual([expect.closeTo(1500, 6), expect.closeTo(1500, 6)]);
    expect(c.ai.raw('selection.distribute', { draftIds: ids.slice(0, 2) }).ok).toBe(false);
    const box = (x0: number, x1: number) => c.draft({ kind: 'polyline', path: c.ring(x0, 0, x1, 500) });
    const full = [box(0, 1000), box(200, 2200), box(1500, 2500)];
    expect(c.ai.raw('selection.distribute', { draftIds: full })).toMatchObject({ ok: false });
  });

  it(`${T} 2.8: rovnoběžné šikmé čáry se rozmístí kolmo k sobě, ne podle spojnice středů`, () => {
    const c = scene();
    const ids = [0, 400, 3000].map((x, i) =>
      c.line({ x: x + i * 200, y: 0 }, { x: x + i * 200 + 1000, y: 2000 }),
    );
    expect(c.ai.raw('selection.distribute', { draftIds: ids })).toMatchObject({ ok: true });
    // Kde čára protíná vodorovnou osu; u rovnoběžek je to poměr jejich kolmých vzdáleností.
    const off = ids.map((id) => ((s) => s.a.x - s.a.y / 2)(c.shape(id) as { a: P }));
    expect(off).toEqual([0, expect.closeTo(1700, 6), 3400]);
  });

  it(`${T} 2.8: okna ve stěně se rozmístí po stěně`, () => {
    const c = scene();
    const walls = room(c);
    const open = (x: number, width: number) =>
      must(
        c.ai.call<string[]>('opening.create', {
          wallId: walls[1],
          center: { x, y: 4000 },
          ...{ width, height: 1200, sill: 900 },
        })[0],
      );
    const ids = [open(800, 600), open(1700, 900), open(5000, 1200)];
    c.ai.call('selection.distribute', { openingIds: ids });
    const o = ids.map((id) => must(c.ai.model().openings[id])).sort((a, b) => a.offset - b.offset);
    const gaps = o.slice(1).map((x, i) => x.offset - must(o[i]).offset - must(o[i]).width);
    expect(gaps[0]).toBeCloseTo(gaps[1] ?? 0, 6);
  });
});

describe(`${T} 2.8: stěny a skupiny`, () => {
  it(`${T} 2.8: okna nahuštěná vlevo se rozmístí, i když by cestou narazila na souseda; překlep v id se odmítne`, () => {
    const c = scene();
    const [wallId] = c.ai.call<string[]>('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.typeId },
      points: [
        { x: 0, y: 0 },
        { x: 9500, y: 0 },
      ],
    });
    const ids = [600, 1700, 2800, 8600].map((x) =>
      must(
        c.ai.call<string[]>('opening.create', {
          ...{ wallId, center: { x, y: 0 }, width: 1000, height: 1200, sill: 900 },
        })[0],
      ),
    );
    const at = () => ids.map((id) => Math.round(must(c.ai.model().openings[id]).offset));
    const start = at();
    expect(c.ai.raw('selection.distribute', { openingIds: [...ids.slice(0, 3), 'x'] }).ok).toBe(false);
    c.ai.call('selection.distribute', { openingIds: ids });
    const step = 8000 / 3;
    expect(at()).toEqual([0, 1, 2, 3].map((i) => Math.round(must(start[0]) + i * step)));
  });

  it(`${T} 2.8: příčky napojené na obvod se rozmístí na stejné světlé mezery, okno jde se stěnou`, () => {
    const c = scene();
    room(c);
    const wall = (x: number) =>
      must(
        c.ai.call<string[]>('wall.chain', {
          ...{ storeyId: c.storeyId, typeId: c.typeId },
          points: [
            { x, y: 0 },
            { x, y: 4000 },
          ],
        })[0],
      );
    const ids = [wall(1000), wall(1800), wall(5000)];
    const openingId = must(
      c.ai.call<string[]>('opening.create', {
        wallId: ids[1],
        ...{ center: { x: 1800, y: 2000 }, width: 800, height: 1970, sill: 0 },
      })[0],
    );
    const offset = c.ai.model().openings[openingId]?.offset;
    c.ai.call('selection.distribute', { wallIds: ids, openingIds: [openingId] });
    const x = ids.map((id) => {
      const w = c.ai.model().elements[id];
      return w?.category === 'wall' && w.path.kind === 'line' ? w.path.start.x : NaN;
    });
    expect(x).toEqual([1000, 3000, 5000]);
    expect(c.ai.model().openings[openingId]?.offset).toBe(offset);
  });

  it(`${T} 2.8: skupina je jeden kus – její prvky zůstanou u sebe`, () => {
    const c = scene();
    const wall = (x: number) =>
      must(
        c.ai.call<string[]>('wall.chain', {
          ...{ storeyId: c.storeyId, typeId: c.typeId },
          points: [
            { x, y: 0 },
            { x, y: 1000 },
          ],
        })[0],
      );
    const [a, b1, b2, d] = [wall(0), wall(1000), wall(1500), wall(8000)];
    c.ai.call('group.create', { memberIds: [b1, b2], name: 'Dvojice' });
    c.ai.call('selection.distribute', { wallIds: [a, b1, b2, d] });
    const x = (id: string) => {
      const w = c.ai.model().elements[id];
      return w?.category === 'wall' && w.path.kind === 'line' ? w.path.start.x : NaN;
    };
    expect(x(b2) - x(b1)).toBeCloseTo(500, 6);
    expect(x(b1) - x(a)).toBeCloseTo(x(d) - x(b2), 6);
    // Část skupiny: její prvky jsou samostatné kusy (úprava uvnitř skupiny).
    c.ai.call('selection.distribute', { wallIds: [a, b1, d] });
    expect(x(b1)).toBeCloseTo(4000, 6);
  });
});

describe(`${T} 2.9: text účařím`, () => {
  it(`${T} 2.9: texty 2,5 a 5 mm mají po srovnání stejné účaří, na čáře leží spodkem písmen`, () => {
    const c = scene();
    const [a, b] = [c.text({ x: 0, y: 1000 }), c.text({ x: 3000, y: 1300 }, 5)];
    const line = c.line({ x: 0, y: 0 }, { x: 5000, y: 0 });
    const y = (id: string) => (c.shape(id) as { at: P }).at.y;
    c.ai.call('draft.alignBaseline', { draftIds: [b], toId: a });
    expect(y(b)).toBeCloseTo(1000 - 125 + 250, 6);
    c.ai.call('draft.alignBaseline', { draftIds: [a, b], toId: line });
    expect([y(a), y(b)]).toEqual([125, 250]);
    c.ai.call('draft.alignBaseline', { draftIds: [a], toId: line, above: true });
    expect(y(a)).toBeCloseTo(125 + (0.6 + 0.3 * 2.5) * 100, 6);
    expect(c.ai.raw('draft.alignBaseline', { draftIds: [a] }).ok).toBe(false);
  });
});
