// AI scénář Razítko (návrh výkresových listů 3.6 a 3.9, etapa V3): „Udělej mi razítko kanceláře z Razítka CZ,
// přidej pod název výkresu text Měřítko: {Měřítko} a dej ho na výkres.“ AI duplikuje vestavěné razítko, vloží
// pole, kreslí čáru 2D kresbou, přiřadí razítko výkresu a z dotazů ověří pole a seznam razítek.
import { describe, expect, it } from 'vitest';
import { room, start } from './scenario-helpers.ts';

interface Blocks {
  blocks: { id: string; name: string; builtin: boolean; sheets: number; size: { w: number; h: number } }[];
  items?: { id: string; kind: string; text?: string }[];
}
interface Fields {
  groups: { key: string; label: string; fields: { key: string; label: string; value: string }[] }[];
}

describe('AI scénář: razítko (V3)', () => {
  it('navrh-vykresove-listy / 3.6: razítko kanceláře z Razítka CZ s polem měřítka na výkrese', () => {
    const c = start();
    room(c);
    c.ai.call('project.setInfo', { values: { officeName: 'Ateliér Vzor' } });
    const [sheetId] = c.ai.call<string[]>('sheet.place', { source: { kind: 'storey', id: c.storeyId } });

    const fields = c.ai.call<Fields>('titleBlock.fields');
    const office = fields.groups.flatMap((g) => g.fields).find((f) => f.key === 'officeName');
    expect(office?.value).toBe('Ateliér Vzor');
    expect(fields.groups.at(-1)?.label).toBe('Výkres');

    const [blockId] = c.ai.call<string[]>('titleBlock.duplicate', {
      sourceId: 'cz',
      name: 'Razítko kanceláře',
    });
    c.ai.call('titleBlock.addField', {
      titleBlockId: blockId,
      field: 'Měřítko',
      prefix: 'Měřítko: ',
      at: { x: 2, y: 64 },
    });
    c.ai.call('titleBlock.update', { titleBlockId: blockId, height: 70 });
    c.ai.call('draft.create', {
      titleBlockId: blockId,
      shape: { kind: 'line', a: { x: 0, y: 61 }, b: { x: 180, y: 61 } },
    });
    c.ai.call('sheet.update', { sheetId, titleBlockId: blockId });

    const list = c.ai.call<Blocks>('titleBlock.list', { titleBlockId: blockId });
    const mine = list.blocks.find((b) => b.id === blockId);
    expect(mine).toMatchObject({
      name: 'Razítko kanceláře',
      builtin: false,
      sheets: 1,
      size: { w: 180, h: 70 },
    });
    expect(list.blocks.filter((b) => b.builtin).map((b) => b.id)).toEqual(['cz', 'cz-studie']);
    expect(list.items?.map((i) => i.text)).toContain('Měřítko: {Měřítko}');
  });

  it('pokyn uživatele 2026-12-13 / kóty v razítku: AI okótuje čáru od okraje a nastaví přesný rozměr', () => {
    const c = start();
    room(c);
    const [blockId] = c.ai.call<string[]>('titleBlock.create', {
      name: 'Razítko s kótou',
      width: 120,
      height: 30,
    });
    const [lineId] = c.ai.call<string[]>('draft.create', {
      titleBlockId: blockId,
      shape: { kind: 'line', a: { x: 38, y: 0 }, b: { x: 38, y: 30 } },
    });
    const [dimId] = c.ai.call<string[]>('titleBlock.addDim', {
      titleBlockId: blockId,
      orientation: 'horizontal',
      a: { kind: 'edge', side: 'left' },
      b: { kind: 'draft', draftId: lineId, vertex: 0 },
      offset: -5,
    });
    const before = c.ai.call<Blocks & { dims: { id: string; value: number }[] }>('titleBlock.list', {
      titleBlockId: blockId,
    });
    expect(before.dims.find((d) => d.id === dimId)?.value).toBeCloseTo(38);
    c.ai.call('titleBlock.setDimValue', { titleBlockId: blockId, dimId, value: 40 });
    const after = c.ai.call<Blocks & { dims: { id: string; value: number }[] }>('titleBlock.list', {
      titleBlockId: blockId,
    });
    expect(after.dims[0]?.value).toBeCloseTo(40);
  });

  it('připomínka uživatele 2026-12-13 / V3b: AI založí prázdné razítko na výkres a srovná dva texty pod sebe posunem o rozměr', () => {
    const c = start();
    room(c);
    const [sheetId] = c.ai.call<string[]>('sheet.place', { source: { kind: 'storey', id: c.storeyId } });
    const [blockId] = c.ai.call<string[]>('titleBlock.create', {
      name: 'Razítko AI',
      width: 150,
      height: 25,
      sheetId,
    });
    const [a] = c.ai.call<string[]>('titleBlock.addField', {
      titleBlockId: blockId,
      field: 'Název výkresu',
      at: { x: 7, y: 3 },
    });
    const [b] = c.ai.call<string[]>('titleBlock.addField', {
      titleBlockId: blockId,
      field: 'Číslo výkresu',
      at: { x: 9, y: 14 },
    });
    // Pole Číslo výkresu přesně pod Název výkresu: posun o vektor (x 7 → 9 je o 2 mm vedle).
    c.ai.call('selection.move', { draftIds: [a], vector: { x: 2, y: 0 } });
    const list = c.ai.call<Omit<Blocks, 'items'> & { items: { id: string; at: { x: number; y: number } }[] }>(
      'titleBlock.list',
      {
        titleBlockId: blockId,
      },
    );
    expect(list.blocks.find((x) => x.id === blockId)?.sheets).toBe(1);
    const xs = list.items.filter((i) => i.id === a || i.id === b).map((i) => i.at.x);
    expect(xs).toEqual([9, 9]);
  });

  it('připomínka uživatele 2026-12-13 / rámeček a zámek: AI nastaví okraje a pero rámečku, posune razítko od rohu a zamkne čáru', () => {
    const c = start();
    room(c);
    const [sheetId] = c.ai.call<string[]>('sheet.place', { source: { kind: 'storey', id: c.storeyId } });
    c.ai.call('sheet.setFrame', {
      sheetIds: [sheetId],
      left: 25,
      top: 5,
      bottom: 5,
      right: 5,
      pen: 6,
      trimMarks: false,
    });
    const info = c.ai.call<{ frame: { left: number; pen: number; trimMarks: boolean } }>('sheet.drawings', {
      sheetId,
    });
    expect(info.frame).toMatchObject({ left: 25, pen: 6, trimMarks: false });
    const [blockId] = c.ai.call<string[]>('titleBlock.create', { width: 150, height: 25, sheetId });
    c.ai.call('titleBlock.update', { titleBlockId: blockId, offset: { x: -10, y: 0 } });
    const list = c.ai.call<{ blocks: { id: string; offset: { x: number; y: number } }[] }>(
      'titleBlock.list',
      {},
    );
    expect(list.blocks.find((b) => b.id === blockId)?.offset).toEqual({ x: -10, y: 0 });
    const [line] = c.ai.call<string[]>('draft.create', {
      titleBlockId: blockId,
      shape: { kind: 'line', a: { x: 40, y: 0 }, b: { x: 40, y: 25 } },
    });
    c.ai.call('draft.update', { draftIds: [line], locked: true });
    expect(() => c.ai.call('selection.move', { draftIds: [line], vector: { x: 5, y: 0 } })).toThrow(/zamčen/);
  });
});
