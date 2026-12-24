// Značka 2D: výběr podle textu, rozložení, oblouk po směru hodin (revize 2026-12-24 RN-22, RN-26, RN-27).
import { describe, expect, it } from 'vitest';
import { arcPoints } from '../item/symbol.ts';
import { arcThrough } from '../item/symbol-edit.ts';
import { fixture } from '../testing/fixture.ts';
import { isTextShape, textBox, viewScale } from '../drafting/text.ts';
import { drawSymbols, SYMBOL_MASK_ROLE, symbolDrafts } from './draw.ts';
import { symbolsAt } from './pick.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
describe('navrh-znacky-2d: značka 2D', () => {
  it('navrh-znacky-2d: oblouk značky po směru hodin přežije úpravu v Editoru 2D', () => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: { x: 0, y: 0 } });
    const typeId = f.model.items[id!]!.typeId;
    const arc = arcThrough({ x: 0, y: 100 }, { x: 70.71, y: 70.71 }, { x: 100, y: 0 }, 'inner')!;
    f.run('itemType.setSymbol', { typeId, detail: 'medium', shapes: [arc] });
    const before = f.model.itemTypes[typeId]!.planSymbols!.medium!;
    const ends = (s: Any) => {
      const q = arcPoints(s.center, s.r, s.from, s.to);
      return q[Math.floor(q.length / 2)];
    };
    const m0 = ends(before.shapes[0]);
    f.run('itemType.editSymbol', { typeId, detail: 'medium' });
    const r = f.editor.execute('itemType.applySymbol', { typeId, detail: 'medium' });
    expect(r.ok ? '' : r.error.message).toBe('');
    const after = f.model.itemTypes[typeId]!.planSymbols!.medium!;
    const m1 = ends(after.shapes[0])!;
    expect(m1.x).toBeCloseTo(m0!.x, 0);
    expect(m1.y).toBeCloseTo(m0!.y, 0);
  });
  it('navrh-znacky-2d: značka jen z textu jde vybrat klikem', () => {
    const f = fixture();
    const [b] = f.run('block.create', { name: 'N', purpose: 'symbol', units: 'model' });
    f.run('draft.create', {
      blockId: b,
      shape: { kind: 'text', at: { x: 0, y: 0 }, text: 'SEVER', height: 5, align: 'left' } as Any,
    });
    const [s] = f.run('symbol.place', { storeyId: f.storeyId, blockId: b, at: { x: 1000, y: 1000 } });
    expect(symbolsAt(f.model, f.model.views[f.viewId]!, { x: 1080, y: 1040 })).toEqual([s]);
  });
  it('revize 2026-12-24 / RN-28: podklad značky zakryje i její text a popisku', () => {
    const f = fixture();
    const [b] = f.run('block.create', { name: 'N', purpose: 'symbol', units: 'model' });
    const draw = (shape: Any) => f.run('draft.create', { blockId: b, shape });
    draw({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 100, y: 0 } });
    draw({ kind: 'text', at: { x: 0, y: 200 }, text: 'SEVER', height: 5, align: 'left' });
    draw({ kind: 'label', tip: { x: 0, y: 0 }, elbow: { x: -100, y: -300 }, text: 'jih', height: 5 });
    f.run('symbol.place', { storeyId: f.storeyId, blockId: b, at: { x: 1000, y: 1000 }, mask: true });
    const view = f.model.views[f.viewId]!;
    const s = Object.values(f.model.symbols)[0]!;
    const mask = drawSymbols(f.model, view, s.owner).find((p) => p.source.role === SYMBOL_MASK_ROLE)!;
    const pts = mask.kind === 'fill' ? mask.polygon : [];
    const need = symbolDrafts(f.model, s, viewScale(view)).flatMap((d) =>
      isTextShape(d.shape) ? textBox(d.shape, viewScale(view)) : [],
    );
    expect(need).toHaveLength(8);
    for (const k of ['x', 'y'] as const) {
      expect(Math.min(...pts.map((p) => p[k]))).toBeLessThanOrEqual(Math.min(...need.map((p) => p[k])));
      expect(Math.max(...pts.map((p) => p[k]))).toBeGreaterThanOrEqual(Math.max(...need.map((p) => p[k])));
    }
  });
  it('navrh-znacky-2d: rozložit značku zadanou dvakrát vytvoří kresbu jednou', () => {
    const f = fixture();
    const [b] = f.run('block.create', { name: 'N', purpose: 'symbol', units: 'model' });
    f.run('draft.create', { blockId: b, shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 100, y: 0 } } });
    const [s] = f.run('symbol.place', { storeyId: f.storeyId, blockId: b, at: { x: 1000, y: 1000 } });
    expect(f.run('symbol.explode', { ids: [s, s] })).toHaveLength(1);
  });
});
