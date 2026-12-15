// AI scénář Editoru 2D (ED2, docs/STAV-editor-2d.md, akceptační list): symbol jako blok, kresba v mm s
// tloušťkou v mm (číslo pera ISO) a barvou, bod vložení, řídicí kóta k bodu vložení, blok z výběru v půdorysu
// – jen JSON voláními nástrojů, stejně jako myš v okně Editoru 2D.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface BlockRow {
  id: string;
  name: string;
  purpose: string;
  units: string;
  base: { x: number; y: number };
  items: number;
}
interface BlockGet {
  block: { id: string; base: { x: number; y: number } };
  items: { id: string; kind: string; pen: number | null; widthMm: number | null; color: string | null }[];
  dims: { id: string; value: number }[];
}

describe('AI scénář: Editor 2D (ED2)', () => {
  it('navrh-editor-2d-2 / ED2 1, 2, 6: symbol, čára 0,5 mm červeně, kóta od bodu vložení 120 → 150', () => {
    const c = start();
    const [blockId] = c.ai.call<string[]>('block.create', { name: 'Značka výšky', purpose: 'symbol' });
    const id = must(blockId);
    const rect = {
      kind: 'polyline',
      path: {
        points: [
          { x: 40, y: 0 },
          { x: 120, y: 0 },
          { x: 120, y: 30 },
          { x: 40, y: 30 },
        ],
        bulges: [0, 0, 0, 0],
        closed: true,
      },
    };
    const [r] = c.ai.call<string[]>('draft.create', { blockId: id, shape: rect, pen: 5, color: '#d32f2f' });
    const got = c.ai.call<BlockGet>('block.get', { blockId: id });
    expect(got.items[0]).toMatchObject({ kind: 'polyline', pen: 5, widthMm: 0.5, color: '#d32f2f' });
    const [dim] = c.ai.call<string[]>('block.addDim', {
      blockId: id,
      orientation: 'horizontal',
      a: { kind: 'base' },
      b: { kind: 'draft', draftId: must(r), vertex: 1 },
      offset: -10,
    });
    expect(c.ai.call<BlockGet>('block.get', { blockId: id }).dims[0]?.value).toBe(120);
    c.ai.call('block.setDimValue', { blockId: id, dimId: must(dim), value: 150 });
    expect(c.ai.call<BlockGet>('block.get', { blockId: id }).dims[0]?.value).toBe(150);
    c.ai.call('draft.update', { draftIds: [must(r)], pen: null });
    expect(c.ai.call<BlockGet>('block.get', { blockId: id }).items[0]).toMatchObject({
      pen: null,
      widthMm: null,
    });
  });

  it('navrh-editor-2d-2 / ED2 4: blok z výběru v půdorysu – kresba zůstane, symbol je v seznamu', () => {
    const c = start();
    const line = { kind: 'line', a: { x: 0, y: 0 }, b: { x: 600, y: 0 } };
    const [a] = c.ai.call<string[]>('draft.create', { storeyId: c.storeyId, shape: line });
    const [b] = c.ai.call<string[]>('draft.create', {
      storeyId: c.storeyId,
      shape: { kind: 'circle', center: { x: 300, y: 0 }, radius: 50 },
    });
    const [blockId] = c.ai.call<string[]>('block.fromSelection', {
      draftIds: [must(a), must(b)],
      base: { x: 300, y: 0 },
      name: 'Osa s kroužkem',
    });
    const rows = c.ai.call<{ blocks: BlockRow[] }>('block.list').blocks;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: blockId, name: 'Osa s kroužkem', units: 'model', items: 2 });
    expect(c.ai.call<{ id: string }[]>('draft.list', { storeyId: c.storeyId })).toHaveLength(2);
  });

  it('navrh-editor-2d-2 / ED2: bod vložení číslem, kopie a smazání bloku', () => {
    const c = start();
    const [id] = c.ai.call<string[]>('block.create', { name: 'Strom', units: 'model' });
    c.ai.call('block.setBase', { blockId: must(id), point: { x: 25, y: -10 } });
    expect(c.ai.call<BlockGet>('block.get', { blockId: must(id) }).block.base).toEqual({ x: 25, y: -10 });
    const [copy] = c.ai.call<string[]>('block.duplicate', { blockId: must(id) });
    c.ai.call('block.update', { blockId: must(copy), name: 'Strom malý' });
    c.ai.call('block.delete', { blockId: must(id) });
    const names = c.ai.call<{ blocks: BlockRow[] }>('block.list').blocks.map((b) => b.name);
    expect(names).toEqual(['Strom malý']);
  });
});
