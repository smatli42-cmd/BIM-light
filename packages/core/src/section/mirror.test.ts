// Otočený směr řezu překlopí celý výkres (zkouška novinek 2. 1. 2027, rozhodl koordinátor): co je nakreslené a okótované,
// sedí dál k domu, texty jsou čitelné a dvojí otočení vrátí původní stav. Míry jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { composeSheet } from '../sheet/compose.ts';
import { toPaper } from '../sheet/layout.ts';
import { roofFixture } from '../testing/layer-dims-fixture.ts';
import { drawSection } from './draw.ts';

const N = 'zkouška novinek 2027-01-02 / otočený řez';
const v = (x: number, y: number) => ({ x, y });
/** Řez je dlouhý 13 m a není souměrný podle domu. */
const LENGTH = 13000;

function scene() {
  const f = roofFixture();
  f.run('section.update', { sectionId: f.sec, start: v(5000, -3000) });
  const draft = (shape: object) => f.run('draft.create', { sectionId: f.sec, shape })[0]!;
  const path = (points: Vec2[], bulges: number[], closed = false) => ({ points, bulges, closed });
  const arc = draft({ kind: 'arc', center: v(4000, 1500), radius: 500, start: 0.3, end: 2 });
  const line = draft({ kind: 'line', a: v(3200.55, 100), b: v(4100, 900) });
  const ids = [
    ...[arc, line],
    draft({ kind: 'polyline', path: path([v(5000, 0), v(5600, 0), v(5600, 700)], [0.4, 0]) }),
    draft({ kind: 'circle', center: v(8000, 1000), radius: 300 }),
    draft({
      ...{ kind: 'hatch', holes: [], hatchId: null, hatchPen: 1, fillColor: '#cccccc', outline: true },
      boundary: path([v(6000, 0), v(7000, 0), v(6500, 800)], [0, 0, 0], true),
    }),
  ];
  const dim = f.run('draft.dimension', {
    ...{ sectionId: f.sec, dim: 'aligned', points: [v(3200.55, 100), v(4100, 900)] },
    at: v(3400, 900),
  })[0]!;
  const text = draft({ kind: 'text', at: v(6000, 1200), text: 'půda', height: 2.5 });
  const label = draft({ kind: 'label', tip: v(7000, 400), elbow: v(7600, 1300), text: 'skříň', height: 2.5 });
  const edge = { kind: 'edge', elementId: f.slab, edge: 'top' };
  const level = (more: object) => f.run('levelDim.create', { sectionId: f.sec, ref: edge, ...more })[0]!;
  const [flag, arrow] = [level({ at: 9100 }), level({ at: 7300, marker: 'arrow' })];
  // Kóty na konec oblouku: výšková i vodorovná od stěny.
  const end = { kind: 'draft', draftId: arc, vertex: 0 };
  const onArc = f.run('levelDim.create', { sectionId: f.sec, ref: end, at: 4700 })[0]!;
  f.run('sectionDim.create', {
    ...{ sectionId: f.sec, offset: 300 },
    a: { kind: 'side', elementId: f.wallId, side: 'right' },
    b: { kind: 'side', elementId: arc, side: 'draft', vertex: 0 },
  });
  const [tag = ''] = f.run('compositionTag.create', {
    ...{ sectionId: f.sec, elementId: f.slab, at: v(6200, -50) },
    points: [v(6200, 1000), v(6700, 1000)],
  });
  const flip = (direction: 'left' | 'right') => f.run('section.update', { sectionId: f.sec, direction });
  return { f, ids, dim, text, label, flag, arrow, onArc, tag, flip };
}
type Scene = ReturnType<typeof scene>;

const own = (x: Scene, id: string): readonly Primitive[] =>
  drawSection(x.f.model, x.f.sec).primitives.filter((p) => JSON.stringify(p.source).includes(`"${id}"`));

/** Rozsah čar a ploch položky po výkrese a na výšku (celé mm). */
function box(prims: readonly Primitive[]) {
  const pts = prims.flatMap((p) => (p.kind === 'line' ? p.points : p.kind === 'text' ? [] : p.polygon));
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(Math.round);
}
/** Bez šumu na posledních místech desetinných čísel. */
const tidy = (x: unknown): unknown =>
  JSON.parse(JSON.stringify(x, (_k, n) => (typeof n === 'number' ? Math.round(n * 1e9) / 1e9 : n)));
const mirrored = ([x0 = 0, x1 = 0, y0 = 0, y1 = 0]: number[]) => [LENGTH - x1, LENGTH - x0, y0, y1];

describe(N, () => {
  it(`${N}: čáry, oblouk, šrafa i kóta 2D leží zrcadlově u stejného místa domu`, () => {
    const x = scene();
    const before = x.ids.map((id) => box(own(x, id)));
    const wall = box(own(x, x.f.wallId));
    const number = own(x, x.dim).find((p) => p.kind === 'text');
    x.flip('right');
    expect(box(own(x, x.f.wallId))).toEqual(mirrored(wall));
    expect(x.ids.map((id) => box(own(x, id)))).toEqual(before.map(mirrored));
    expect(x.f.model.drafts[x.dim]!.shape).toMatchObject({
      points: [{ x: 9799.45 }, { x: 8900 }, { x: 9600 }],
    });
    expect(own(x, x.dim).find((p) => p.kind === 'text')).toEqual(
      expect.objectContaining({ text: (number as { text: string }).text }),
    );
  });

  it(`${N}: texty zůstanou čitelné a leží na svém místě, popiska a popis skladby jdou na druhou stranu`, () => {
    const x = scene();
    const tagBox = box(own(x, x.tag));
    x.flip('right');
    const text = own(x, x.text).find((p) => p.kind === 'text');
    expect(text).toMatchObject({ text: 'půda', at: { x: 7000 } });
    expect((text as { angle?: number }).angle ?? 0).toBe(0);
    expect(x.f.model.drafts[x.text]!.shape).toMatchObject({ align: 'right' });
    expect(x.f.model.drafts[x.label]!.shape).toMatchObject({ tip: v(6000, 400), elbow: v(5400, 1300) });
    expect(x.f.model.compositionTags[x.tag]).toMatchObject({ side: 'left', align: 'right' });
    mirrored(tagBox).forEach((n, i) => expect(Math.abs(box(own(x, x.tag))[i]! - n)).toBeLessThanOrEqual(1));
  });

  it(`${N}: výškové kóty jdou s domem, kóta na konec oblouku drží svůj konec`, () => {
    const x = scene();
    const value = () =>
      x.f.editor.query('sectionDim.list', { sectionId: x.f.sec }) as {
        ok: boolean;
        data: { value: number }[];
      };
    const was = value().data.map((d) => d.value);
    const z = own(x, x.onArc).find((p) => p.kind === 'text');
    x.flip('right');
    const dims = x.f.model.levelDims;
    expect([dims[x.flag]?.at, dims[x.arrow]?.at, dims[x.arrow]?.side]).toEqual([3900, 5700, 'left']);
    expect(own(x, x.onArc).find((p) => p.kind === 'text')).toMatchObject({
      text: (z as { text: string }).text,
    });
    expect(value().data.map((d) => d.value)).toEqual(was);
  });

  it(`${N}: jeden krok Zpět; dvojí otočení i prohozené konce tam a zpět vrátí původní výkres`, () => {
    const x = scene();
    const before = x.f.model;
    x.flip('right');
    const flipped = x.f.model;
    x.f.editor.undo();
    expect(x.f.model).toBe(before);
    x.flip('right');
    x.flip('left');
    expect(tidy(x.f.model)).toEqual(tidy(before));
    const { points } = x.f.model.sections[x.f.sec]!;
    x.f.run('section.update', { sectionId: x.f.sec, points: [...points].reverse() });
    for (const k of ['drafts', 'levelDims', 'sectionDims', 'compositionTags', 'sheets'] as const)
      expect(tidy(x.f.model[k]), k).toEqual(tidy(flipped[k]));
  });

  it(`${N}: oříznutá kresba na listu ukazuje stejný kus domu na stejném místě papíru`, () => {
    const x = scene();
    const [sheetId = ''] = x.f.run('sheet.place', { source: { kind: 'section', id: x.f.sec } });
    const drawing = () => x.f.model.sheets[sheetId]!.drawings[0]!;
    const crop = { min: v(3000, -500), max: v(6000, 2500) };
    x.f.run('sheet.cropDrawing', { sheetId, drawingId: drawing().id, crop });
    const rect = () => composeSheet(x.f.model, sheetId)!.drawings[0]!.rect;
    const [was, before] = [rect(), drawing()];
    x.flip('right');
    expect(drawing().crop).toEqual({ min: v(7000, -500), max: v(10000, 2500) });
    for (const k of ['x', 'y', 'w', 'h'] as const) expect(rect()[k]).toBeCloseTo(was[k], 6);
    expect(toPaper(drawing(), 100, v(10000, 0)).x).toBeCloseTo(toPaper(before, 100, v(6000, 0)).x, 6);
    x.flip('left');
    expect(drawing()).toEqual(before);
  });

  it(`${N}: skrytá čára, konec úrovně a značka 2D se překlopí také`, () => {
    const x = scene();
    const { f } = x;
    const face = box(own(x, f.wallId))[0]!;
    const lines = () => own(x, f.wallId).filter((p) => p.kind === 'line').length;
    const all = lines();
    f.run('view.hideLine', { viewId: f.sec, at: v(face, 300), tolerance: 20 });
    const [block] = f.run('block.create', { name: 'Postava', purpose: 'symbol', units: 'model' });
    f.run('draft.create', { blockId: block, shape: { kind: 'line', a: v(0, 0), b: v(300, 1800) } });
    const [man = ''] = f.run('symbol.place', { sectionId: f.sec, blockId: block, at: v(6000, 0) });
    f.run('section.setStoreyLevelExtent', { sectionId: f.sec, storeyId: f.storeyId, end: 'right', x: 12000 });
    const before = f.model;
    const [hidden, body] = [lines(), box(own(x, man))];
    expect(box(own(x, f.wallId))[0]).toBeDefined();
    x.flip('right');
    expect(f.model.sections[f.sec]!.hiddenLines).toHaveLength(1);
    expect(lines()).toBe(hidden);
    expect(all).toBeGreaterThanOrEqual(hidden);
    expect(box(own(x, man))).toEqual(mirrored(body));
    expect(f.model.sections[f.sec]!.storeyLevelExtents?.[f.storeyId]).toEqual({ left: 1000 });
    x.flip('left');
    expect(tidy(f.model)).toEqual(tidy(before));
  });
});
