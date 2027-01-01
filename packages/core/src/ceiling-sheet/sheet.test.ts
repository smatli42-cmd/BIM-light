// Výkres podhledů na list (navrh-podhledy P6; akceptační list docs/STAV-podhledy.md).
import { describe, expect, it } from 'vitest';
import { flat, living } from '../ceiling/testing.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { dimensionLine } from '../dimension/align.ts';
import { measureDimension } from '../dimension/measure.ts';
import { sectionDimValue } from '../section-dim/points.ts';
import { scheduleTable } from '../schedule/table.ts';
import { crowded } from '../sheet/layout.ts';
import type { Sheet } from '../sheet/types.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { boxOf, type LevelBox } from '../ceiling/level-box.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, room } from '../testing/fixture.ts';
import { vec } from '../geometry/index.ts';
import { sheetDims } from './follow-dims.ts';
import { detailsOf } from './follow-details.ts';
import { ceilingLegend } from './legend.ts';
import { mainSectionOf } from './layout.ts';

type Fix = ReturnType<typeof living>;
const viewOf = (t: Pick<Fix, 'f'>) => Object.values(t.f.model.views).find((v) => v.kind === 'ceiling')!;
function made<T extends Pick<Fix, 'f'>>(t: T) {
  const viewId = viewOf(t).id;
  const ids = t.f.run('ceiling.createSheet', { viewId });
  const m = () => t.f.model;
  const sheet = () => m().sheets[ids[0] as string] as Sheet;
  const dims = () => sheetDims(m(), viewId);
  const values = (side: 'x' | 'y') =>
    dims()
      .filter((d) => (d.refs[0] as { edge: number }).edge < 2 === (side === 'x'))
      .map((d) => Math.round(measureDimension(m(), d)));
  const legend = () => ceilingLegend(m(), m().views[viewId]!).map((r) => r.label);
  const list = () => {
    const def = Object.values(m().schedules).find((d) => d.source === 'ceilings')!;
    return scheduleTable(m(), def.id)!.rows.map((r) => Object.values(r.cells).join(' | '));
  };
  return { ...t, viewId, ids, m, sheet, dims, values, legend, list, details: () => detailsOf(m(), viewId) };
}
const plain = () => {
  const t = flat();
  t.add({ clearHeight: 2650 });
  return made(t);
};

describe('navrh-podhledy P6: výkres na list', () => {
  it('navrh-podhledy P6: holý podhled má A3 1 : 50, dvě kóty, řez s výškami a žádný detail', () => {
    const x = plain();
    expect(x.sheet().format.key).toBe('A3');
    expect(x.m().views[x.viewId]?.scale).toBe(50);
    expect([x.values('x'), x.values('y')]).toEqual([[7200], [5000]]);
    expect(x.details()).toEqual([]);
    const s = x.m().sections[mainSectionOf(x.m(), x.sheet())!.source.id]!;
    expect(Object.values(x.m().sectionDims).map((d) => sectionDimValue(x.m(), s, d))).toEqual([2650, 150]);
    expect(x.list().at(-1)).toContain('36,00 m²');
  });

  it('fronta-nalezu ZN2812-4: v řezu číslo kóty neleží přes výškovou značku stropu ani rámeček přes čáru pásu', () => {
    const f = fixture();
    room(f, 4200, 3000);
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(2100, 1500) });
    const [ceilingId] = f.run('ceiling.create', { roomId, preset: 'band', clearHeight: 2850 });
    // Řez založený dřív (Dvě okna) má výškovou značku nejvyššího bodu, výkres ho převezme.
    f.run('section.create', { kind: 'section', points: [vec(2100, -800), vec(2100, 3800)] });
    const x = made({ f });
    const id = mainSectionOf(x.m(), x.sheet())!.source.id;
    const boxes = (pick: (p: Primitive) => boolean) =>
      drawSection(x.m(), id).primitives.flatMap((p) =>
        p.kind === 'line' && pick(p) ? [boxOf(p.points)] : [],
      );
    const cross = (a: LevelBox, b: LevelBox) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
    const text = drawSection(x.m(), id).primitives.find((p) => p.kind === 'text' && p.text === '150');
    if (text?.kind !== 'text') throw new Error('chybí kóta 150');
    const half = (textWidth('150', text.heightMm) / 2) * 50;
    const wide = (text.heightMm / 2) * 50;
    const number = { x0: text.at.x - wide, x1: text.at.x + wide, y0: text.at.y - half, y1: text.at.y + half };
    const marks = boxes((p) => p.source.role === 'výšková kóta');
    expect(marks.length).toBeGreaterThan(0);
    expect(marks.filter((b) => cross(number, { ...b, y1: b.y1 + 1 }))).toEqual([]);
    const frames = boxes((p) => p.source.role === 'výška podhledu').filter((b) => b.x1 - b.x0 > 1);
    const faces = boxes((p) => p.source.role !== 'výška podhledu' && p.source.elementId === ceilingId);
    expect(frames).toHaveLength(3);
    expect(faces.length).toBeGreaterThan(0);
    expect(frames.flatMap((a) => faces.filter((b) => cross(a, { ...b, y1: b.y1 + 1 })))).toEqual([]);
    // Větší mezera číslo vrátí doprostřed, ručně posunuté zůstane, kde ho uživatel nechal.
    const high = () => Object.values(x.m().sectionDims).find((d) => d.sectionId === id && d.b.kind === 'ceiling' && d.b.level === 'structure')!; // prettier-ignore
    expect(high().textShift).toBeLessThan(0);
    f.run('ceiling.update', { ceilingIds: [ceilingId], clearHeight: 2400 });
    expect(high().textShift).toBeUndefined();
    f.run('sectionDim.update', { dimId: high().id, textShift: 40 });
    f.run('ceiling.update', { ceilingIds: [ceilingId], clearHeight: 2850 });
    expect(high().textShift).toBe(40);
  });

  it('navrh-podhledy P6: obývák má kóty úrovní, odstupů a kaslíků a detail každého použitého kaslíku', () => {
    const x = made(living());
    expect(x.sheet().format.key).toBe('A3');
    expect(x.values('x')).toMatchInlineSnapshot(`
      [
        500,
        500,
        1800,
        800,
        3100,
        500,
        7200,
      ]
    `);
    expect(x.values('y')).toMatchInlineSnapshot(`
      [
        200,
        500,
        1150,
        900,
        750,
        1000,
        500,
        5000,
      ]
    `);
    expect(x.details().map((s) => [s.mark, s.name, s.scale])).toMatchInlineSnapshot(`
      [
        [
          "D1",
          "LED kaslík",
          10,
        ],
        [
          "D2",
          "Záclonový kaslík",
          10,
        ],
      ]
    `);
    expect(x.legend()).toMatchInlineSnapshot(`
      [
        "PO1  SDK deska 12,5 mm, CD profily po 500 mm, přímé závěsy",
        "Skladba a výška spodního líce",
        "Změna výšky, viditelná hrana",
        "Zadní čelo kaslíku",
        "LED pásek v kaslíku",
        "Kolejnice záclony",
        "Záclona",
      ]
    `);
    expect(x.list()).toMatchInlineSnapshot(`
      [
        "PO1 | SDK hladký, základní | +2,650 | 18,84 m²",
        "PO1 | SDK hladký, pás po obvodu | +2,500 | 8,70 m²",
        "PO1 | SDK hladký, nad linkou | +2,400 | 5,40 m²",
        "PO1 | SDK hladký, ostrůvek | +2,400 | 1,62 m²",
        "KL | LED kaslík, výška 150 / 250 | 4,37 m² | 21,30 m",
        "Č | Rovné čelo, výška 100 / 250 | 1,13 m² | 5,10 m",
        "KZ | Záclonový kaslík, výška 300 | 2,16 m² | 7,20 m",
        "LED | LED pásek 3000 K, 9,6 W/m |  | 21,30 m",
        " | Podhled celkem |  | 34,56 m²",
      ]
    `);
    expect(crowded(x.m(), x.sheet(), new Set(x.sheet().drawings.map((d) => d.id)))).toBe(false);
  });

  it('navrh-podhledy P6: druhé spuštění nic nezaloží a Zpět vrátí všechno jedním krokem', () => {
    const t = living();
    const before = t.f.model;
    const x = made(t);
    const after = x.m();
    expect(t.f.run('ceiling.createSheet', { viewId: x.viewId })).toEqual([]);
    expect(x.m()).toBe(after);
    t.f.editor.undo();
    expect(t.f.model).toEqual(before);
  });

  it('navrh-podhledy P6: smazaná kóta a smazaný detail se po změně podhledu nevrátí', () => {
    const x = made(living());
    const [d] = x.dims();
    const [detail] = x.details();
    x.f.run('dimension.delete', { dimensionIds: [d!.id] });
    x.f.run('section.delete', { sectionId: detail!.id });
    const n = x.dims().length;
    x.f.run('ceiling.update', { ceilingIds: [x.ceilingId], clearHeight: 2600 });
    x.f.run('ceiling.moveLevel', { ceilingId: x.ceilingId, levelId: x.island, vector: { x: 100, y: 0 } });
    expect(x.dims()).toHaveLength(n);
    expect(x.details()).toHaveLength(1);
  });

  it('navrh-podhledy P6: rovné hrany zruší detail i řádek legendy, nový kaslík je přidá', () => {
    const x = made(living());
    for (const a of [x.band, x.island])
      x.f.run('ceiling.setEdge', { ceilingId: x.ceilingId, a, b: 'base', edge: 'straight' });
    expect(x.details().map((s) => s.name)).toEqual(['Záclonový kaslík']);
    expect(x.legend()).not.toContain('LED pásek v kaslíku');
    expect(x.list().join()).not.toContain('LED');
    const n = x.sheet().drawings.length;
    x.f.run('ceiling.setEdge', { ceilingId: x.ceilingId, a: x.island, b: 'base', edge: 'led' });
    expect(x.legend()).toContain('LED pásek v kaslíku');
    expect(x.sheet().drawings).toHaveLength(n + 1);
    expect(checkIntegrity(x.m())).toEqual([]);
  });

  it('navrh-podhledy P6: posunutá kresba zůstane, ostatní se přerovnají', () => {
    const x = made(living());
    const d = x.sheet().drawings.at(-1)!;
    x.f.run('sheet.moveDrawing', { sheetId: x.sheet().id, drawingId: d.id, at: { x: 240, y: 90 } });
    x.f.run('ceiling.setEdge', { ceilingId: x.ceilingId, a: x.drop, b: 'base', edge: 'floating' });
    expect(x.sheet().drawings.find((y) => y.id === d.id)?.at).toEqual({ x: 240, y: 90 });
    expect(x.details()).toHaveLength(3);
  });

  it('navrh-podhledy P6: větší místnost dostane větší papír a hlášku proč', () => {
    const f = fixture();
    room(f, 16000, 9000);
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(3600, 2500) });
    f.run('ceiling.create', { roomId, clearHeight: 2500 });
    const viewId = viewOf({ f }).id;
    const r = f.editor.execute('ceiling.createSheet', { viewId });
    const sheet = r.ok && f.model.sheets[r.created[0]!];
    expect(sheet && sheet.format.key).not.toBe('A3');
    expect(r.ok && r.notes?.join()).toContain('Na A3 v měřítku 1 : 50 se výkres nevejde');
  });

  it('navrh-podhledy P6: smazaný pohled, list i podhled nenechá rozbitou vazbu', () => {
    for (const drop of ['view', 'sheet', 'ceiling'] as const) {
      const x = made(living());
      if (drop === 'view') x.f.run('view.delete', { viewId: x.viewId });
      if (drop === 'sheet') x.f.run('sheet.delete', { sheetId: x.sheet().id });
      if (drop === 'ceiling') x.f.run('ceiling.delete', { ceilingIds: [x.ceilingId] });
      expect([drop, checkIntegrity(x.m())]).toEqual([drop, []]);
      if (drop === 'sheet') expect(x.f.run('ceiling.createSheet', { viewId: x.viewId })).toHaveLength(1);
    }
  });

  it('navrh-podhledy P6: dva pohledy na strop mají kóty společné a smazání prvního je druhému nechá', () => {
    const x = made(living());
    const n = x.dims().length;
    const [copy] = x.f.run('view.save', { viewId: x.viewId, name: 'Podhledy B' }) as [string];
    const [second] = x.f.run('ceiling.createSheet', { viewId: copy }) as [string];
    expect(sheetDims(x.m(), copy)).toHaveLength(n);
    const crop = () => x.m().sheets[second]!.drawings.find((d) => d.source.id === copy)!.crop;
    expect(crop()).toEqual(x.sheet().drawings.find((d) => d.source.id === x.viewId)!.crop);
    x.f.run('view.delete', { viewId: x.viewId });
    expect(sheetDims(x.m(), copy)).toHaveLength(n);
    expect(checkIntegrity(x.m())).toEqual([]);
  });

  it('navrh-podhledy P6: ruční a zamčená kóta zmizí s podhledem a s úrovní', () => {
    const x = made(living());
    x.f.run('dimension.setLocked', { dimensionId: x.dims()[0]!.id, locked: true });
    x.f.run('ceiling.deleteLevel', { ceilingId: x.ceilingId, levelId: x.band });
    expect(checkIntegrity(x.m())).toEqual([]);
    x.f.run('dimension.setLocked', { dimensionId: x.dims().at(-1)!.id, locked: true });
    x.f.run('ceiling.delete', { ceilingIds: [x.ceilingId] });
    expect(checkIntegrity(x.m())).toEqual([]);
    expect(x.dims()).toEqual([]);
  });

  it('navrh-podhledy P6: větší podhled převezme řez i s výškovými kótami', () => {
    const x = made(living());
    const big = [vec(9000, 0), vec(17000, 0), vec(17000, 6000), vec(9000, 6000)];
    x.f.run('slab.create', {
      storeyId: x.f.storeyId,
      typeId: x.m().elements[x.slabId]!.typeId,
      outline: big,
    });
    const [id] = x.f.run('ceiling.create', { storeyId: x.f.storeyId, points: big, clearHeight: 2300 });
    const s = x.m().sections[mainSectionOf(x.m(), x.sheet())!.source.id]!;
    expect(s.points[0]!.x).toBeGreaterThan(8900);
    const own = Object.values(x.m().sectionDims).filter((d) => d.sectionId === s.id);
    expect(own.map((d) => (d.a as { ceilingId: string }).ceilingId)).toEqual([id, id]);
    expect(Math.round(sectionDimValue(x.m(), s, own[0]!) ?? 0)).toBe(2300);
  });

  it('navrh-podhledy P6: vedle sebe ležící podhledy mají kóty mimo sebe navzájem', () => {
    const t = flat();
    const box = (x: number, y: number, w: number, d: number) =>
      [vec(x, y), vec(x + w, y), vec(x + w, y + d), vec(x, y + d)]; // prettier-ignore
    const own = [box(0, 0, 3600, 5000), box(4400, 2400, 2000, 2000), box(4800, 300, 1200, 1200)];
    for (const points of own) t.add({ points, clearHeight: 2600 });
    const x = made(t);
    const inside = x.dims().filter((d) => {
      const l = dimensionLine(x.m(), d)!;
      const [px, py] = [(l.start.x + l.end.x) / 2, (l.start.y + l.end.y) / 2];
      return own.some((b) => px > b[0]!.x && px < b[2]!.x && py > b[0]!.y && py < b[2]!.y);
    });
    expect(inside).toEqual([]);
    expect(x.dims().length).toBeGreaterThanOrEqual(6);
  });

  it('navrh-podhledy P6: kóty detailů mají míry kaslíku a jdou za jeho druhem', () => {
    const x = made(living());
    const of = (i: number) => {
      const s = x.details()[i]!;
      return Object.values(x.m().sectionDims)
        .filter((d) => d.sectionId === s.id)
        .map((d) => Math.round(sectionDimValue(x.m(), s, d) ?? NaN))
        .sort((a, b) => a - b);
    };
    expect([of(0), of(1)]).toEqual([
      [30, 100, 150],
      [200, 300],
    ]);
    const { typeId } = x.details()[1]!.ceilingDetail!;
    x.f.run('ceilingEdgeType.update', { edgeTypeId: typeId, width: 250 });
    expect(of(1)).toEqual([250, 300]);
  });

  it('navrh-podhledy P6: přepsané číslo kóty posune úroveň a změní šířku pásu i kaslíku', () => {
    const x = made(living());
    const by = (a: string, b: string) =>
      x.dims().find((d) => {
        const k = d.refs.map((r) => (r as { boardId: string }).boardId);
        return k[0] === a && k[1] === b;
      })!;
    const set = (id: string, value: number) => x.f.run('dimension.setValue', { dimensionId: id, value });
    set(by('room', x.band).id, 600);
    expect(x.values('x')[0]).toBe(600);
    const width = by(x.island, x.island);
    set(width.id, 2000);
    expect(Math.round(measureDimension(x.m(), x.m().dimensions[width.id]!))).toBe(2000);
  });
});
