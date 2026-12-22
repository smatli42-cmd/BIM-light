// Příkaz dxf.import a převod na značky (docs/navrh-znacky-2d.md 9.1, 9.3, kap. 12; etapa Z4).
import { describe, expect, it } from 'vitest';
import { directionOf, dxfKind, dxfUnits } from '../../dxf/symbols.ts';
import { readDxf } from '../../dxf/drawing.ts';
import {
  dxfBlock,
  dxfCircle,
  dxfEntity,
  dxfFile,
  dxfInsert,
  dxfLayer,
  dxfLine,
  UKAZKA_DXF,
} from '../../samples/dxf-ukazka.ts';
import { symbolLibrary } from '../../symbol/library.ts';
import { aiClient } from '../../testing/ai-client.ts';
import { sequentialIds } from '../../ids/index.ts';
import { createEmptyProject } from '../../model/create.ts';
import { createCoreRegistry } from '../all.ts';
import { Editor } from '../editor.ts';
import type { DraftItem } from '../../drafting/types.ts';

const rect = (w: number, h: number, x = 0, y = 0) =>
  dxfLine('0', x, y, x + w, y) + dxfLine('0', x + w, y, x + w, y + h) + dxfLine('0', x + w, y + h, x, y + h);
const load = (content: string, p: Record<string, unknown> = {}) => {
  const ai = aiClient();
  const r = ai.raw('dxf.import', { content, ...p });
  const m = ai.model();
  return { ai, r, m, lib: symbolLibrary(m).symbols, drafts: Object.values(m.drafts) as DraftItem[] };
};
const dims = (content: string, p: Record<string, unknown> = {}) => {
  const { lib, r } = load(content, p);
  expect(r.error).toBeUndefined();
  return lib.map((s) => [s.width, s.height]);
};

describe('navrh-znacky-2d / Z4: dxf.import', () => {
  it('9.1: každý blok = značka s jménem bloku, směrem z názvu a kategorií; jeden krok Zpět', () => {
    const { m, lib, r } = load(UKAZKA_DXF, { category: 'sc-sanitary-2d' });
    expect(r.ok).toBe(true);
    expect(lib.map((s) => s.name).sort()).toEqual(
      ['Muž – zepředu', 'Ramínko – pohled', 'WC_bok', 'WC_pohled', 'WC_pudorys'].sort(),
    );
    const by = Object.fromEntries(Object.values(m.blocks).map((b) => [b.name, b]));
    expect(by['WC_pudorys']).toMatchObject({ direction: 'top', category: 'sc-sanitary-2d', units: 'model' });
    expect(by['WC_bok']?.direction).toBe('elevation');
    const newId = sequentialIds();
    const ed = new Editor(createEmptyProject(newId), { registry: createCoreRegistry(), newId });
    expect(ed.execute('dxf.import', { content: UKAZKA_DXF }).ok).toBe(true);
    ed.undo();
    expect(Object.keys(ed.model.blocks)).toHaveLength(0);
    expect(Object.keys(ed.model.drafts)).toHaveLength(0);
  });

  it('ED8 2: jednotky – cm × 10, bez jednotek odhad (1 750 mm, 175 cm, 1,75 m)', () => {
    expect(dims(dxfFile({ units: 5, entities: rect(36, 68) }))).toEqual([[360, 680]]);
    const guess = (h: number) => dxfUnits(readDxf(dxfFile({ entities: rect(h / 3, h) })));
    expect([1750, 175, 1.75].map((h) => guess(h).unit)).toEqual(['mm', 'cm', 'm']);
    expect(guess(175).guessed).toBe(true);
    expect(dims(dxfFile({ units: 6, entities: rect(3, 6) }), { units: 'cm' })).toEqual([[30, 60]]);
  });

  it('9.1: druh – nad 300 mm modelová, menší výkresová', () => {
    const kind = (h: number) => dxfKind(readDxf(dxfFile({ units: 4, entities: rect(h, h) })), 'mm');
    expect([20, 300, 301].map(kind)).toEqual(['paper', 'paper', 'model']);
  });

  it('9.3: velikost – poměr, šířka zachová poměr stran, obě natáhnou i oblouky', () => {
    const f = dxfFile({ units: 4, entities: dxfCircle('0', 0, 0, 500) });
    expect(dims(f, { factor: 0.8 })).toEqual([[800, 800]]);
    expect(dims(f, { width: 450 })).toEqual([[450, 450]]);
    expect(dims(f, { width: 600, height: 300 })).toEqual([[600, 300]]);
  });

  it('9.1: bod vložení – počátek, dole uprostřed, střed; daleký výkres (S-JTSK) se nepřevezme s posunem', () => {
    const box = (p: Record<string, unknown>, x = 100) => {
      const { drafts } = load(dxfFile({ units: 4, entities: rect(400, 600, x, 0) }), p);
      return (drafts[0]!.shape as { a: { x: number; y: number } }).a;
    };
    expect(box({})).toEqual({ x: 100, y: 0 });
    expect(box({ base: 'bottomCenter' })).toEqual({ x: -200, y: 0 });
    expect(box({ base: 'center' })).toEqual({ x: -200, y: -300 });
    expect(box({}, 7e8)).toEqual({ x: -200, y: -300 });
  });

  it('9.3: čáry a barvy – výchozí 0,25 a barva zdroje, vše černě jedním perem, tabulka hladina × barva', () => {
    const f = dxfFile({
      units: 4,
      layers: dxfLayer('A', 1, 50) + dxfLayer('B', 3),
      entities: dxfLine('A', 0, 0, 500, 0) + dxfLine('B', 0, 0, 0, 500),
    });
    const look = (p: Record<string, unknown>) => load(f, p).drafts.map((d) => [d.pen, d.color, d.lineType]);
    expect(look({})).toEqual([
      [5, '#ff0000', 'solid'],
      [3, '#00ff00', 'solid'],
    ]);
    expect(look({ colors: 'black', pen: 2 })).toEqual([
      [2, '#000000', 'solid'],
      [2, '#000000', 'solid'],
    ]);
    const lineMap = [
      { from: { layer: 'A', color: '#FF0000' }, pen: 6, color: '#123456', lineType: 'dashed' },
      { from: { layer: 'B' }, skip: true },
    ];
    expect(look({ lineMap })).toEqual([[6, '#123456', 'dashed']]);
  });

  it('9.1: hlásí, co se přeskočilo, a zdvojené čáry vynechá', () => {
    const line = dxfLine('0', 0, 0, 500, 0);
    const { drafts, ai } = load(dxfFile({ units: 4, entities: line + line + dxfEntity('3DSOLID', '0') }));
    expect(drafts).toHaveLength(1);
    const r = ai.raw('dxf.import', { content: UKAZKA_DXF, blocks: ['WC_pudorys'] });
    expect(r.ok && r.notes?.join(' ')).toMatch(/WC_pudorys.*Přeskočeno z DXF: vypnutá hladina POPIS 1/);
  });

  it('9.1: chyby jsou jasné a model se nezmění', () => {
    const err = (c: string, p = {}) => {
      const { r, m } = load(c, p);
      expect(Object.keys(m.blocks)).toHaveLength(0);
      return r.error?.message ?? '';
    };
    expect(err('AC1032 nesmysl')).toMatch(/není textový výkres DXF/);
    expect(err(dxfFile({}))).toMatch(/žádná kresba/);
    expect(err(UKAZKA_DXF, { blocks: ['nic'] })).toMatch(/není/);
    expect(err(UKAZKA_DXF, { width: 100 })).toMatch(/jen jedné značce/);
    expect(err(UKAZKA_DXF, { pen: 99 })).toMatch(/Pero 99/);
    expect(err(UKAZKA_DXF, { category: 'sc-levels' })).toMatch(/výkresovým/);
  });

  it('9.1: drobná kresba na papír projde příkazy 2D kresby (krátká čára, malý kroužek, text)', () => {
    const f = dxfFile({
      units: 4,
      entities:
        rect(8, 5) +
        dxfLine('0', 0, 0, 0.3, 0) +
        dxfCircle('0', 2, 2, 0.4) +
        dxfEntity('TEXT', '0', [10, 0], [20, 0], [40, 2.5], [1, 'S']),
    });
    const { ai, drafts } = load(f);
    expect(drafts.find((d) => d.shape.kind === 'text')?.shape).toMatchObject({ height: 2.5 });
    for (const d of drafts)
      expect(ai.raw('draft.update', { draftIds: [d.id], pen: 2 }).error).toBeUndefined();
  });

  it('9.1: vlastní název značky nezruší směr ze jména bloku', () => {
    const { m } = load(UKAZKA_DXF, { blocks: ['WC_pudorys'], name: 'Toaleta' });
    expect(Object.values(m.blocks)).toMatchObject([{ name: 'Toaleta', direction: 'top' }]);
  });

  it('9.1: směr z názvu', () => {
    const names = ['WC_pudorys', 'WCfront', 'pohled shora', 'Strom – TOP', 'Zátoka', 'skříň bok'];
    expect(names.map(directionOf)).toEqual(['top', 'elevation', 'top', 'top', undefined, 'elevation']);
  });

  it('9.1: měřítko vloženého bloku velikost značky nemění, zvolí se blok sám', () => {
    const f = dxfFile({
      units: 4,
      blocks: dxfBlock('x', rect(400, 400)),
      entities: dxfInsert('x', 5000, 0, [50, 30]),
    });
    expect(dims(f)).toEqual([[400, 400]]);
  });
});
