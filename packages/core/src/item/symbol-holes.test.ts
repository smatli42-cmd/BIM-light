// Otvor ve výplni půdorysné značky typu předmětu (revize 2026-12-24 RN-59): přežije úpravu v Editoru 2D,
// natáhne se s kusem, kreslí se jako otvor a klik do něj výplň nevybere.
import { describe, expect, it } from 'vitest';
import { drawView } from '../view/draw-view.ts';
import type { Vec2 } from '../geometry/index.ts';
import { straightRing } from '../drafting/path.ts';
import { polyArea } from '../stair/polyline.ts';
import { fixture } from '../testing/fixture.ts';
import { pickSymbolShape } from './symbol-edit.ts';
import { flatten, symbolSound } from './symbol.ts';
import { underPlan } from './seating/plan.ts';
import type { SymbolFill } from './types.ts';

const box = (x: number, y: number, d: number): Vec2[] => [
  { x, y },
  { x: x + d, y },
  { x: x + d, y: y + d },
  { x, y: y + d },
];
const P = 'revize 2026-12-24 / RN-59';

function placed() {
  const f = fixture();
  const [id] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: { x: 0, y: 0 } });
  const typeId = f.model.items[id!]!.typeId;
  return { f, id: id!, typeId };
}
const fillOf = (f: ReturnType<typeof fixture>, typeId: string) =>
  f.model.itemTypes[typeId]!.planSymbols!.medium!.shapes.find((s) => s.kind === 'fill') as SymbolFill;

describe(`${P}: otvor ve výplni značky předmětu`, () => {
  it(`${P}: výplň s ostrůvkem z Editoru 2D má otvor ve značce i po druhé úpravě`, () => {
    const { f, typeId } = placed();
    const [blockId] = f.run('itemType.editSymbol', { typeId, detail: 'medium' });
    const hatch = { kind: 'hatch', hatchId: null, hatchPen: 1, fillColor: '#dddddd', outline: true };
    const shape = {
      ...hatch,
      boundary: straightRing(box(50, 50, 300)),
      holes: [straightRing(box(150, 150, 100))],
    };
    f.run('draft.create', { blockId, shape });
    f.run('itemType.applySymbol', { typeId, detail: 'medium' });
    const first = fillOf(f, typeId);
    expect(first.holes).toHaveLength(1);
    expect(polyArea(first.holes![0]!)).toBeCloseTo(100 * 100, 0);
    f.run('itemType.editSymbol', { typeId, detail: 'medium' });
    f.run('itemType.applySymbol', { typeId, detail: 'medium' });
    expect(fillOf(f, typeId)).toEqual(first);
  });

  it(`${P}: itemType.setSymbol s otvorem – v půdorysu je vyplněná jen plocha kolem otvoru`, () => {
    const { f, id, typeId } = placed();
    const shapes = [{ kind: 'fill', points: box(0, 0, 400), holes: [box(100, 100, 200)] }];
    for (const detail of ['coarse', 'medium', 'fine'])
      f.run('itemType.setSymbol', { typeId, detail, shapes });
    const s = f.model.itemTypes[typeId]!.planSymbols!.medium!;
    const [flat] = flatten(s.shapes, 2, 1);
    expect(flat!.kind === 'fill' && polyArea(flat!.holes![0]!)).toBeCloseTo(400 * 200, 0);
    const fill = drawView(f.model, f.viewId).primitives.find(
      (p) => p.kind === 'fill' && p.source.elementId === id,
    );
    expect(fill?.kind === 'fill' && polyArea(fill.polygon)).toBeCloseTo(400 * 400 - 200 * 200, 0);
    expect(pickSymbolShape(s.shapes, { x: 200, y: 200 }, 5)).toBe(-1);
    expect(pickSymbolShape(s.shapes, { x: 50, y: 200 }, 5)).toBe(0);
  });

  it(`${P}: kus pod deskou – ve výřezu desky zůstane otvor ve výplni`, () => {
    const fill = { kind: 'fill', points: box(0, 0, 400), holes: [box(150, 150, 50)] } as const;
    const [out] = underPlan([{ ...fill, holes: [...fill.holes] }], [box(100, 100, 200)], 'medium').filter(
      (s) => s.kind === 'fill',
    );
    expect(out!.kind === 'fill' && out!.holes).toHaveLength(1);
  });

  it(`${P}: otvor se dvěma body příkaz odmítne, poškozený otvor v souboru značku vyřadí`, () => {
    const { f, typeId } = placed();
    const bad = [{ kind: 'fill', points: box(0, 0, 400), holes: [box(1, 1, 2).slice(0, 2)] }];
    const r = f.editor.execute('itemType.setSymbol', { typeId, detail: 'medium', shapes: bad });
    expect(r.ok ? '' : r.error.message).toMatch(/otvor ve výplni potřebuje aspoň 3 body/);
    const broken = { kind: 'fill', points: box(0, 0, 400), holes: [null] } as unknown as SymbolFill;
    expect(symbolSound({ width: 400, depth: 400, shapes: [broken] })).toBe(false);
  });
});
